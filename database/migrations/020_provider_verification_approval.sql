BEGIN;

-- AFRO TRUST INVESTMENTS
-- MIGRATION 020: PROVIDER AND ACTIVITY APPROVAL

CREATE TABLE IF NOT EXISTS public.provider_activity_review_history (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    provider_id uuid NOT NULL
        REFERENCES public.provider_profiles(id) ON DELETE CASCADE,
    activity_id uuid NOT NULL
        REFERENCES public.provider_activities(id) ON DELETE CASCADE,
    moderator_id uuid NOT NULL
        REFERENCES public.profiles(id) ON DELETE RESTRICT,
    previous_status text NOT NULL,
    new_status text NOT NULL
        CHECK (new_status IN ('pending','approved','rejected','suspended')),
    notes text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS provider_activity_review_history_provider_idx
ON public.provider_activity_review_history(provider_id, created_at DESC);

ALTER TABLE public.provider_activity_review_history ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.provider_activity_review_history
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT ON public.provider_activity_review_history
TO service_role;

-- Public users must not see activities belonging to
-- unverified or inactive providers.

DROP POLICY IF EXISTS "Public can view approved provider activities"
ON public.provider_activities;

CREATE POLICY "Public can view approved provider activities"
ON public.provider_activities
FOR SELECT TO anon, authenticated
USING (
    status = 'approved'
    AND EXISTS (
        SELECT 1
        FROM public.provider_profiles pp
        WHERE pp.id = provider_activities.provider_id
          AND pp.verification_status = 'verified'
          AND pp.is_active = true
    )
);

CREATE OR REPLACE FUNCTION public.review_marketplace_provider(
    p_actor_user_id uuid,
    p_provider_id uuid,
    p_new_status text,
    p_reason text DEFAULT NULL,
    p_activity_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_actor_role text;
    v_provider public.provider_profiles%ROWTYPE;
    v_activity public.provider_activities%ROWTYPE;
    v_reason text := NULLIF(BTRIM(p_reason), '');
    v_now timestamptz := now();
    v_action text;
BEGIN
    -- Only the backend service role may invoke this function.
    -- The backend must obtain the actor ID from authenticated user data.

    IF current_user <> 'service_role' THEN
        RAISE EXCEPTION 'Service role required'
            USING ERRCODE = '42501';
    END IF;

    SELECT role INTO v_actor_role
    FROM public.profiles
    WHERE id = p_actor_user_id
      AND is_active = true;

    IF v_actor_role IS NULL
       OR v_actor_role NOT IN ('admin', 'super_admin') THEN
        RAISE EXCEPTION 'Active administrator required'
            USING ERRCODE = '42501';
    END IF;

    SELECT * INTO v_provider
    FROM public.provider_profiles
    WHERE id = p_provider_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Provider not found'
            USING ERRCODE = 'P0002';
    END IF;

    -- PROVIDER REVIEW

    IF p_activity_id IS NULL THEN

        IF p_new_status IS NULL
           OR p_new_status NOT IN (
               'under_review',
               'verified',
               'rejected',
               'suspended'
           ) THEN
            RAISE EXCEPTION 'Invalid provider review status';
        END IF;

        IF p_new_status IN ('rejected','suspended')
           AND v_reason IS NULL THEN
            RAISE EXCEPTION 'Reason required';
        END IF;

        IF v_provider.verification_status = p_new_status THEN
            RAISE EXCEPTION 'Provider already has requested status';
        END IF;

        IF p_new_status = 'verified'
           AND v_provider.is_active IS NOT TRUE
           AND v_provider.verification_status <> 'suspended' THEN
            RAISE EXCEPTION 'Inactive provider cannot be verified';
        END IF;

        v_action := CASE
            WHEN v_provider.verification_status = 'suspended'
                 AND p_new_status = 'verified'
            THEN 'reactivated'
            ELSE p_new_status
        END;

        UPDATE public.provider_profiles
        SET verification_status = p_new_status,
            is_active = CASE
                WHEN p_new_status = 'suspended' THEN false
                WHEN v_provider.verification_status = 'suspended'
                     AND p_new_status = 'verified' THEN true
                ELSE is_active
            END,
            verified_at = CASE
                WHEN p_new_status = 'verified' THEN v_now
                WHEN p_new_status IN ('rejected','suspended') THEN NULL
                ELSE verified_at
            END,
            verified_by = CASE
                WHEN p_new_status = 'verified' THEN p_actor_user_id
                WHEN p_new_status IN ('rejected','suspended') THEN NULL
                ELSE verified_by
            END,
            suspended_at = CASE
                WHEN p_new_status = 'suspended' THEN v_now
                ELSE NULL
            END,
            suspension_reason = CASE
                WHEN p_new_status = 'suspended' THEN v_reason
                ELSE NULL
            END,
            updated_at = v_now
        WHERE id = p_provider_id;

        INSERT INTO public.provider_verification_history (
            provider_id,
            moderator_id,
            action,
            previous_status,
            new_status,
            notes
        )
        VALUES (
            p_provider_id,
            p_actor_user_id,
            v_action,
            v_provider.verification_status,
            p_new_status,
            v_reason
        );

        RETURN jsonb_build_object(
            'provider_id', p_provider_id,
            'previous_status', v_provider.verification_status,
            'new_status', p_new_status,
            'scope', 'provider'
        );
    END IF;

    -- ACTIVITY REVIEW

    IF p_new_status IS NULL
       OR p_new_status NOT IN ('approved','rejected','suspended') THEN
        RAISE EXCEPTION 'Invalid activity review status';
    END IF;

    IF p_new_status IN ('rejected','suspended')
       AND v_reason IS NULL THEN
        RAISE EXCEPTION 'Reason required';
    END IF;

    SELECT * INTO v_activity
    FROM public.provider_activities
    WHERE id = p_activity_id
      AND provider_id = p_provider_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Activity not found for provider'
            USING ERRCODE = 'P0002';
    END IF;

    IF v_activity.status = p_new_status THEN
        RAISE EXCEPTION 'Activity already has requested status';
    END IF;

    IF p_new_status = 'approved'
       AND (
           v_provider.verification_status <> 'verified'
           OR v_provider.is_active IS NOT TRUE
       ) THEN
        RAISE EXCEPTION 'Provider must be verified and active';
    END IF;

    UPDATE public.provider_activities
    SET status = p_new_status,
        approved_at = CASE
            WHEN p_new_status = 'approved' THEN v_now
            ELSE NULL
        END,
        approved_by = CASE
            WHEN p_new_status = 'approved' THEN p_actor_user_id
            ELSE NULL
        END,
        updated_at = v_now
    WHERE id = p_activity_id;

    INSERT INTO public.provider_activity_review_history (
        activity_id,
        provider_id,
        moderator_id,
        previous_status,
        new_status,
        notes
    )
    VALUES (
        p_activity_id,
        p_provider_id,
        p_actor_user_id,
        v_activity.status,
        p_new_status,
        v_reason
    );

    RETURN jsonb_build_object(
        'provider_id', p_provider_id,
        'activity_id', p_activity_id,
        'previous_status', v_activity.status,
        'new_status', p_new_status,
        'scope', 'activity'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.review_marketplace_provider(
    uuid,uuid,text,text,uuid
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.review_marketplace_provider(
    uuid,uuid,text,text,uuid
) TO service_role;

COMMIT;

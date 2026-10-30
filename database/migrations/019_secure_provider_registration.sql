BEGIN;

-- ============================================================
-- AFRO TRUST INVESTMENTS
-- MIGRATION 019: SECURE MARKETPLACE PROVIDER REGISTRATION
-- ============================================================

CREATE OR REPLACE FUNCTION public.register_marketplace_provider(
    p_user_id uuid,
    p_provider_kind text,
    p_display_name text,
    p_business_name text DEFAULT NULL,
    p_bio text DEFAULT NULL,
    p_public_phone text DEFAULT NULL,
    p_public_whatsapp text DEFAULT NULL,
    p_public_email text DEFAULT NULL,
    p_activity_category_ids bigint[] DEFAULT '{}'::bigint[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_provider_id uuid;
    v_activity_id bigint;
    v_activity_count integer;
    v_valid_activity_count integer;
BEGIN

    -- 1. Verify that the user has an active account.

    IF NOT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = p_user_id
          AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Active user profile not found';
    END IF;

    -- 2. Prevent duplicate provider registration.

    IF EXISTS (
        SELECT 1
        FROM public.provider_profiles
        WHERE user_id = p_user_id
    ) THEN
        RAISE EXCEPTION 'Provider profile already exists';
    END IF;

    -- 3. Validate provider type.

    IF p_provider_kind IS NULL
       OR p_provider_kind NOT IN (
           'individual',
           'business',
           'company',
           'organization'
       )
    THEN
        RAISE EXCEPTION 'Invalid provider type';
    END IF;

    -- 4. Validate display name.

    IF NULLIF(BTRIM(p_display_name), '') IS NULL THEN
        RAISE EXCEPTION 'Provider display name is required';
    END IF;

    -- 5. Require at least one activity.

    IF COALESCE(array_length(p_activity_category_ids, 1), 0) = 0 THEN
        RAISE EXCEPTION 'At least one provider activity is required';
    END IF;

    -- 6. Reject NULL or duplicate activity IDs.

    IF EXISTS (
        SELECT 1
        FROM unnest(p_activity_category_ids) AS selected(activity_id)
        WHERE selected.activity_id IS NULL
    ) THEN
        RAISE EXCEPTION 'Activity IDs cannot be NULL';
    END IF;

    SELECT COUNT(*)
    INTO v_activity_count
    FROM unnest(p_activity_category_ids) AS selected(activity_id);

    IF v_activity_count <> (
        SELECT COUNT(DISTINCT selected.activity_id)
        FROM unnest(p_activity_category_ids) AS selected(activity_id)
    ) THEN
        RAISE EXCEPTION 'Duplicate activity IDs are not allowed';
    END IF;

    -- 7. Confirm all selected activities exist.

    SELECT COUNT(*)
    INTO v_valid_activity_count
    FROM public.provider_activity_categories
    WHERE id = ANY(p_activity_category_ids);

    IF v_activity_count <> v_valid_activity_count THEN
        RAISE EXCEPTION 'One or more provider activities are invalid';
    END IF;

    -- 8. Create provider profile.
    -- Verification must always start as pending.

    INSERT INTO public.provider_profiles (
        user_id,
        provider_kind,
        display_name,
        business_name,
        bio,
        public_phone,
        public_whatsapp,
        public_email,
        verification_status,
        is_active
    )
    VALUES (
        p_user_id,
        p_provider_kind,
        BTRIM(p_display_name),
        NULLIF(BTRIM(p_business_name), ''),
        NULLIF(BTRIM(p_bio), ''),
        NULLIF(BTRIM(p_public_phone), ''),
        NULLIF(BTRIM(p_public_whatsapp), ''),
        NULLIF(BTRIM(p_public_email), ''),
        'pending',
        true
    )
    RETURNING id INTO v_provider_id;

    -- 9. Create private-details record.
    -- Sensitive identity documents are added later.

    INSERT INTO public.provider_private_details (
        provider_id
    )
    VALUES (
        v_provider_id
    );

    -- 10. Register activities.
    -- All activities begin as pending.
    -- The first selected activity becomes primary.

    FOR v_activity_id IN
        SELECT selected.activity_id
        FROM unnest(p_activity_category_ids)
             WITH ORDINALITY AS selected(activity_id, position)
        ORDER BY selected.position
    LOOP

        INSERT INTO public.provider_activities (
            provider_id,
            activity_category_id,
            is_primary,
            status
        )
        VALUES (
            v_provider_id,
            v_activity_id,
            v_activity_id = p_activity_category_ids[1],
            'pending'
        );

    END LOOP;

    -- 11. Return newly created provider ID.

    RETURN v_provider_id;

END;
$$;

-- ============================================================
-- FUNCTION SECURITY
-- The function has exactly 9 parameters.
-- Only the backend service_role may execute it.
-- ============================================================

REVOKE ALL ON FUNCTION public.register_marketplace_provider(
    uuid,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    bigint[]
) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.register_marketplace_provider(
    uuid,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    bigint[]
) FROM anon, authenticated;

GRANT EXECUTE ON FUNCTION public.register_marketplace_provider(
    uuid,
    text,
    text,
    text,
    text,
    text,
    text,
    text,
    bigint[]
) TO service_role;

COMMIT;

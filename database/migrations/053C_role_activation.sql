BEGIN;

-- =====================================================
-- AFRO TRUST INVESTMENTS
-- PHASE 053C: COMMERCIAL ROLE SYNCHRONIZATION
-- =====================================================

CREATE OR REPLACE FUNCTION public.sync_broker_role_053c()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN

    IF TG_OP = 'DELETE' THEN

        UPDATE public.user_roles
        SET is_active = FALSE,
            updated_at = NOW()
        WHERE user_id = OLD.user_id
          AND role = 'broker';

        RETURN OLD;

    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF OLD.user_id IS DISTINCT FROM NEW.user_id THEN

            UPDATE public.user_roles
            SET is_active = FALSE,
                updated_at = NOW()
            WHERE user_id = OLD.user_id
              AND role = 'broker';

        END IF;
    END IF;

    INSERT INTO public.user_roles (
        user_id,
        role,
        is_active
    )
    VALUES (
        NEW.user_id,
        'broker',
        COALESCE(
            NEW.verification_status = 'verified',
            FALSE
        )
    )
    ON CONFLICT (user_id, role)
    DO UPDATE SET
        is_active = EXCLUDED.is_active,
        updated_at = NOW();

    RETURN NEW;

END;
$function$;


DROP TRIGGER IF EXISTS
    trg_sync_broker_role_053c
ON public.brokers;

CREATE TRIGGER trg_sync_broker_role_053c
AFTER INSERT
OR UPDATE OF verification_status, user_id
OR DELETE
ON public.brokers
FOR EACH ROW
EXECUTE FUNCTION public.sync_broker_role_053c();


-- Synchronize supplier roles using all provider profiles
-- belonging to the affected account.

CREATE OR REPLACE FUNCTION public.sync_supplier_role_053c(
    target_user uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN

    INSERT INTO public.user_roles (
        user_id,
        role,
        is_active
    )
    VALUES (
        target_user,
        'supplier',
        EXISTS (
            SELECT 1
            FROM public.provider_profiles p
            WHERE p.user_id = target_user
              AND p.verification_status = 'verified'
              AND p.is_active IS TRUE
        )
    )
    ON CONFLICT (user_id, role)
    DO UPDATE SET
        is_active = EXCLUDED.is_active,
        updated_at = NOW();

END;
$function$;


CREATE OR REPLACE FUNCTION public.assign_provider_supplier_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN

    IF TG_OP = 'DELETE' THEN

        IF EXISTS (
            SELECT 1
            FROM public.profiles
            WHERE id = OLD.user_id
        ) THEN
            PERFORM public.sync_supplier_role_053c(
                OLD.user_id
            );
        END IF;

        RETURN OLD;

    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF OLD.user_id IS DISTINCT FROM NEW.user_id THEN

            PERFORM public.sync_supplier_role_053c(
                OLD.user_id
            );

        END IF;
    END IF;

    PERFORM public.sync_supplier_role_053c(
        NEW.user_id
    );

    RETURN NEW;

END;
$function$;


DROP TRIGGER IF EXISTS
    trg_assign_provider_supplier_role
ON public.provider_profiles;

CREATE TRIGGER trg_assign_provider_supplier_role
AFTER INSERT
OR UPDATE OF verification_status, is_active, user_id
OR DELETE
ON public.provider_profiles
FOR EACH ROW
EXECUTE FUNCTION public.assign_provider_supplier_role();


-- Restrict direct execution of privileged functions.

REVOKE ALL ON FUNCTION
    public.sync_broker_role_053c()
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION
    public.sync_supplier_role_053c(uuid)
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION
    public.assign_provider_supplier_role()
FROM PUBLIC, anon, authenticated;


-- Synchronize existing broker profiles.

INSERT INTO public.user_roles (
    user_id,
    role,
    is_active
)
SELECT
    user_id,
    'broker',
    COALESCE(
        verification_status = 'verified',
        FALSE
    )
FROM public.brokers
ON CONFLICT (user_id, role)
DO UPDATE SET
    is_active = EXCLUDED.is_active,
    updated_at = NOW();


-- Synchronize existing provider profiles.

INSERT INTO public.user_roles (
    user_id,
    role,
    is_active
)
SELECT
    user_id,
    'supplier',
    BOOL_OR(
        verification_status = 'verified'
        AND is_active IS TRUE
    )
FROM public.provider_profiles
GROUP BY user_id
ON CONFLICT (user_id, role)
DO UPDATE SET
    is_active = EXCLUDED.is_active,
    updated_at = NOW();



-- PHASE 053C FINAL CONSISTENCY CHECKS

-- Deactivate obsolete broker assignments.

UPDATE public.user_roles ur
SET is_active = FALSE,
    updated_at = NOW()
WHERE ur.role = 'broker'
AND ur.is_active IS TRUE
AND NOT EXISTS (
    SELECT 1
    FROM public.brokers b
    WHERE b.user_id = ur.user_id
      AND b.verification_status = 'verified'
);

-- Deactivate obsolete supplier assignments.

UPDATE public.user_roles ur
SET is_active = FALSE,
    updated_at = NOW()
WHERE ur.role = 'supplier'
AND ur.is_active IS TRUE
AND NOT EXISTS (
    SELECT 1
    FROM public.provider_profiles p
    WHERE p.user_id = ur.user_id
      AND p.verification_status = 'verified'
      AND p.is_active IS TRUE
);

-- Abort the migration if inconsistent roles remain.

DO $check$
BEGIN

    IF EXISTS (
        SELECT 1
        FROM public.user_roles ur
        WHERE ur.role = 'broker'
          AND ur.is_active IS TRUE
          AND NOT EXISTS (
              SELECT 1
              FROM public.brokers b
              WHERE b.user_id = ur.user_id
                AND b.verification_status = 'verified'
          )
    ) THEN
        RAISE EXCEPTION 'Broker synchronization failed';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.user_roles ur
        WHERE ur.role = 'supplier'
          AND ur.is_active IS TRUE
          AND NOT EXISTS (
              SELECT 1
              FROM public.provider_profiles p
              WHERE p.user_id = ur.user_id
                AND p.verification_status = 'verified'
                AND p.is_active IS TRUE
          )
    ) THEN
        RAISE EXCEPTION 'Supplier synchronization failed';
    END IF;

END;
$check$;


COMMIT;

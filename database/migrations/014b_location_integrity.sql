-- ============================================================
-- AFRO TRUST INVESTMENTS
-- MIGRATION 014b: LOCATION INTEGRITY AND VALIDATION
-- Run after migrations 014 and 014a.
-- ============================================================

BEGIN;

-- 1. Classify administrative and marketplace locations.

ALTER TABLE public.administrative_units
ADD COLUMN IF NOT EXISTS classification_status text
NOT NULL DEFAULT 'unverified';

ALTER TABLE public.administrative_units
DROP CONSTRAINT IF EXISTS administrative_units_classification_check;

ALTER TABLE public.administrative_units
ADD CONSTRAINT administrative_units_classification_check
CHECK (
    classification_status IN (
        'unverified',
        'legacy_locality',
        'official',
        'verified_locality'
    )
);

-- Mark imported legacy records without changing their names.

UPDATE public.administrative_units
SET classification_status = 'legacy_locality'
WHERE source_name = 'afro_trust_legacy'
  AND classification_status = 'unverified';

-- 2. Prevent duplicate imported source references.

CREATE UNIQUE INDEX IF NOT EXISTS
uq_admin_units_source_reference
ON public.administrative_units (
    source_name,
    source_reference
)
WHERE source_name IS NOT NULL
  AND source_reference IS NOT NULL;

-- 3. Validate country, district and parent relationships.

CREATE OR REPLACE FUNCTION
public.validate_administrative_unit_integrity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
DECLARE
    parent_country bigint;
    parent_district bigint;
    linked_district_country bigint;
    cycle_found boolean;
BEGIN

    -- Ensure the referenced district belongs to the country.

    IF NEW.district_id IS NOT NULL THEN

        SELECT d.country_id
        INTO linked_district_country
        FROM public.districts d
        WHERE d.id = NEW.district_id;

        IF linked_district_country IS DISTINCT FROM NEW.country_id THEN
            RAISE EXCEPTION
                'Administrative unit district and country do not match';
        END IF;

    END IF;

    -- Root locations do not need a parent.

    IF NEW.parent_id IS NULL THEN
        RETURN NEW;
    END IF;

    -- Prevent direct self-parenting.

    IF NEW.parent_id = NEW.id THEN
        RAISE EXCEPTION
            'An administrative unit cannot be its own parent';
    END IF;

    -- Check the immediate parent.

    SELECT p.country_id, p.district_id
    INTO parent_country, parent_district
    FROM public.administrative_units p
    WHERE p.id = NEW.parent_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'Administrative unit parent does not exist';
    END IF;

    IF parent_country IS DISTINCT FROM NEW.country_id THEN
        RAISE EXCEPTION
            'Administrative unit and parent must belong to the same country';
    END IF;

    IF NEW.district_id IS NOT NULL
       AND parent_district IS NOT NULL
       AND NEW.district_id <> parent_district THEN

        RAISE EXCEPTION
            'Administrative unit and parent have different districts';

    END IF;

    -- Prevent cycles involving multiple administrative units.

    WITH RECURSIVE ancestors AS (
        SELECT
            p.id,
            p.parent_id,
            ARRAY[p.id] AS visited
        FROM public.administrative_units p
        WHERE p.id = NEW.parent_id

        UNION ALL

        SELECT
            p.id,
            p.parent_id,
            a.visited || p.id
        FROM public.administrative_units p
        JOIN ancestors a
            ON p.id = a.parent_id
        WHERE NOT p.id = ANY(a.visited)
    )
    SELECT EXISTS (
        SELECT 1
        FROM ancestors
        WHERE id = NEW.id
           OR parent_id = ANY(visited)
    )
    INTO cycle_found;

    IF cycle_found THEN
        RAISE EXCEPTION
            'Circular administrative hierarchy is not allowed';
    END IF;

    RETURN NEW;

END;
$function$;

-- 4. Activate validation on insert and update.

DROP TRIGGER IF EXISTS
trg_validate_administrative_unit_integrity
ON public.administrative_units;

CREATE TRIGGER
trg_validate_administrative_unit_integrity
BEFORE INSERT OR UPDATE
ON public.administrative_units
FOR EACH ROW
EXECUTE FUNCTION
public.validate_administrative_unit_integrity();

-- 5. Automatically maintain updated_at.

CREATE OR REPLACE FUNCTION
public.update_administrative_unit_timestamp()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS
trg_update_administrative_unit_timestamp
ON public.administrative_units;

CREATE TRIGGER
trg_update_administrative_unit_timestamp
BEFORE UPDATE
ON public.administrative_units
FOR EACH ROW
EXECUTE FUNCTION
public.update_administrative_unit_timestamp();

COMMIT;

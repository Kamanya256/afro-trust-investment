-- ============================================================
-- AFRO TRUST INVESTMENTS
-- MIGRATION 014a: SEED EXISTING UGANDA LOCATIONS
-- ============================================================
-- Preserves all existing location records.
-- Imports existing districts and legacy cities/areas.
-- Does not claim legacy cities/areas are official administrative units.
-- Safe to rerun for the same legacy source records.

BEGIN;

-- Prevent concurrent executions of this import.
SELECT pg_advisory_xact_lock(14014, 1);

-- 1. Import existing districts.
INSERT INTO public.administrative_units (
    country_id,
    district_id,
    name,
    unit_type,
    source_name,
    source_reference
)
SELECT
    d.country_id,
    d.id,
    d.name,
    'district',
    'afro_trust_legacy',
    'legacy:district:' || d.id::text
FROM public.districts d
WHERE NOT EXISTS (
    SELECT 1
    FROM public.administrative_units au
    WHERE au.source_name = 'afro_trust_legacy'
      AND au.source_reference = 'legacy:district:' || d.id::text
);

-- 2. Import existing city records as legacy localities.
-- Their official administrative classifications remain unverified.
INSERT INTO public.administrative_units (
    country_id,
    district_id,
    parent_id,
    name,
    unit_type,
    source_name,
    source_reference
)
SELECT
    d.country_id,
    c.district_id,
    parent.id,
    c.name,
    'other',
    'afro_trust_legacy',
    'legacy:city:' || c.id::text
FROM public.cities c
JOIN public.districts d
    ON d.id = c.district_id
JOIN public.administrative_units parent
    ON parent.source_name = 'afro_trust_legacy'
   AND parent.source_reference = 'legacy:district:' || d.id::text
WHERE NOT EXISTS (
    SELECT 1
    FROM public.administrative_units au
    WHERE au.source_name = 'afro_trust_legacy'
      AND au.source_reference = 'legacy:city:' || c.id::text
);

-- 3. Import existing areas.
-- Prefer their existing city relationship, otherwise district.
INSERT INTO public.administrative_units (
    country_id,
    district_id,
    parent_id,
    name,
    unit_type,
    source_name,
    source_reference,
    latitude,
    longitude
)
SELECT
    d.country_id,
    d.id,
    COALESCE(city_parent.id, district_parent.id),
    a.name,
    'other',
    'afro_trust_legacy',
    'legacy:area:' || a.id::text,
    a.latitude,
    a.longitude
FROM public.areas a
LEFT JOIN public.cities c
    ON c.id = a.city_id
JOIN public.districts d
    ON d.id = COALESCE(c.district_id, a.district_id)
LEFT JOIN public.administrative_units city_parent
    ON city_parent.source_name = 'afro_trust_legacy'
   AND city_parent.source_reference = 'legacy:city:' || c.id::text
JOIN public.administrative_units district_parent
    ON district_parent.source_name = 'afro_trust_legacy'
   AND district_parent.source_reference = 'legacy:district:' || d.id::text
WHERE NOT EXISTS (
    SELECT 1
    FROM public.administrative_units au
    WHERE au.source_name = 'afro_trust_legacy'
      AND au.source_reference = 'legacy:area:' || a.id::text
);

COMMIT;

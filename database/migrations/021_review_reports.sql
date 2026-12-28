-- AFRO TRUST INVESTMENTS
-- Migration 021: Independent Review Reporting
-- Preserves existing reviews and ratings.

BEGIN;

CREATE TABLE IF NOT EXISTS public.marketplace_review_reports (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    review_id uuid NOT NULL
        REFERENCES public.marketplace_order_reviews(id)
        ON DELETE CASCADE,

    provider_id uuid NOT NULL
        REFERENCES public.provider_profiles(id)
        ON DELETE CASCADE,

    reported_by uuid NOT NULL
        REFERENCES public.profiles(id),

    reason text NOT NULL
        CHECK (char_length(btrim(reason)) BETWEEN 5 AND 1000),

    status text NOT NULL DEFAULT 'pending'
        CHECK (
            status IN (
                'pending',
                'under_review',
                'resolved',
                'dismissed'
            )
        ),

    admin_notes text,

    resolved_by uuid
        REFERENCES public.profiles(id),

    resolved_at timestamptz,

    created_at timestamptz NOT NULL DEFAULT now(),

    updated_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT marketplace_review_reports_unique
        UNIQUE (review_id, provider_id)
);

CREATE INDEX IF NOT EXISTS
marketplace_review_reports_status_idx
ON public.marketplace_review_reports (
    status,
    created_at DESC
);

CREATE INDEX IF NOT EXISTS
marketplace_review_reports_provider_idx
ON public.marketplace_review_reports (
    provider_id,
    created_at DESC
);

ALTER TABLE public.marketplace_review_reports
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.marketplace_review_reports
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE
ON public.marketplace_review_reports
TO service_role;

COMMIT;

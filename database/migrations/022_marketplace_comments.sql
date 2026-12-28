-- AFRO TRUST INVESTMENTS
-- Migration 022: Marketplace Comments and Recommendations

BEGIN;

CREATE TABLE IF NOT EXISTS public.marketplace_comments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    provider_id uuid NOT NULL
        REFERENCES public.provider_profiles(id)
        ON DELETE CASCADE,

    customer_user_id uuid NOT NULL
        REFERENCES public.profiles(id)
        ON DELETE CASCADE,

    target_type text NOT NULL
        CHECK (
            target_type IN (
                'product',
                'service',
                'portfolio'
            )
        ),

    target_id uuid NOT NULL,

    comment_text text NOT NULL
        CHECK (
            char_length(btrim(comment_text))
            BETWEEN 2 AND 2000
        ),

    is_recommendation boolean NOT NULL DEFAULT false,

    status text NOT NULL DEFAULT 'pending'
        CHECK (
            status IN (
                'pending',
                'approved',
                'rejected',
                'hidden'
            )
        ),

    provider_response text
        CHECK (
            provider_response IS NULL
            OR char_length(provider_response) <= 2000
        ),

    reviewed_by uuid
        REFERENCES public.profiles(id),

    reviewed_at timestamptz,

    moderation_reason text,

    created_at timestamptz NOT NULL DEFAULT now(),

    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS marketplace_comments_provider_idx
ON public.marketplace_comments (
    provider_id,
    status,
    created_at DESC
);

CREATE INDEX IF NOT EXISTS marketplace_comments_target_idx
ON public.marketplace_comments (
    target_type,
    target_id,
    status
);

CREATE INDEX IF NOT EXISTS marketplace_comments_customer_idx
ON public.marketplace_comments (
    customer_user_id,
    created_at DESC
);

CREATE TABLE IF NOT EXISTS public.marketplace_comment_images (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    comment_id uuid NOT NULL
        REFERENCES public.marketplace_comments(id)
        ON DELETE CASCADE,

    storage_path text NOT NULL UNIQUE,

    caption text,

    sort_order integer NOT NULL DEFAULT 0
        CHECK (sort_order >= 0),

    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS marketplace_comment_images_comment_idx
ON public.marketplace_comment_images (
    comment_id,
    sort_order
);

ALTER TABLE public.marketplace_comments
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.marketplace_comment_images
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.marketplace_comments
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON public.marketplace_comment_images
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.marketplace_comments
TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.marketplace_comment_images
TO service_role;

COMMIT;

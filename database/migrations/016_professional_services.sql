-- ============================================================
-- AFRO TRUST INVESTMENTS
-- MIGRATION 016: PROFESSIONAL SERVICES MARKETPLACE
-- ============================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.professional_services (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    provider_id uuid NOT NULL
        REFERENCES public.provider_profiles(id),

    activity_category_id bigint NOT NULL
        REFERENCES public.provider_activity_categories(id),

    title text NOT NULL,
    slug text NOT NULL,
    description text,

    experience_required boolean NOT NULL DEFAULT false,

    service_mode text NOT NULL DEFAULT 'onsite'
        CHECK (
            service_mode IN (
                'onsite',
                'remote',
                'both'
            )
        ),

    approval_status text NOT NULL DEFAULT 'pending'
        CHECK (
            approval_status IN (
                'pending',
                'approved',
                'rejected',
                'suspended'
            )
        ),

    is_active boolean NOT NULL DEFAULT true,

    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),

    UNIQUE(provider_id, slug)
);

CREATE TABLE IF NOT EXISTS public.service_packages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    service_id uuid NOT NULL
        REFERENCES public.professional_services(id)
        ON DELETE CASCADE,

    package_name text NOT NULL,
    description text,

    estimated_duration_hours numeric(10,2)
        CHECK (estimated_duration_hours > 0),

    is_active boolean NOT NULL DEFAULT true,

    created_at timestamptz NOT NULL DEFAULT now(),

    UNIQUE(id, service_id)
);

CREATE TABLE IF NOT EXISTS public.service_pricing (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    service_id uuid NOT NULL
        REFERENCES public.professional_services(id)
        ON DELETE CASCADE,

    package_id uuid,

    pricing_model text NOT NULL
        CHECK (
            pricing_model IN (
                'fixed',
                'hourly',
                'daily',
                'quotation'
            )
        ),

    amount numeric(16,2)
        CHECK (amount >= 0),

    currency text NOT NULL DEFAULT 'UGX',

    valid_from timestamptz NOT NULL DEFAULT now(),
    valid_until timestamptz,

    created_at timestamptz NOT NULL DEFAULT now(),

    CHECK (
        valid_until IS NULL
        OR valid_until > valid_from
    ),

    CHECK (
        pricing_model = 'quotation'
        OR amount IS NOT NULL
    ),

    FOREIGN KEY (package_id, service_id)
        REFERENCES public.service_packages(id, service_id)
        ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.service_media (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    service_id uuid NOT NULL
        REFERENCES public.professional_services(id)
        ON DELETE CASCADE,

    media_url text NOT NULL,

    media_type text NOT NULL DEFAULT 'image'
        CHECK (
            media_type IN ('image','video')
        ),

    caption text,
    sort_order integer NOT NULL DEFAULT 0,

    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.service_availability (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    service_id uuid NOT NULL
        REFERENCES public.professional_services(id)
        ON DELETE CASCADE,

    day_of_week integer NOT NULL
        CHECK (day_of_week BETWEEN 0 AND 6),

    start_time time NOT NULL,
    end_time time NOT NULL,

    is_available boolean NOT NULL DEFAULT true,

    created_at timestamptz NOT NULL DEFAULT now(),

    CHECK (end_time > start_time),

    UNIQUE(service_id, day_of_week, start_time, end_time)
);

-- ============================================================
-- INDEXES
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_professional_services_provider
ON public.professional_services(provider_id);

CREATE INDEX IF NOT EXISTS idx_professional_services_activity
ON public.professional_services(activity_category_id);

CREATE INDEX IF NOT EXISTS idx_professional_services_status
ON public.professional_services(approval_status);

CREATE INDEX IF NOT EXISTS idx_service_packages_service
ON public.service_packages(service_id);

CREATE INDEX IF NOT EXISTS idx_service_pricing_service
ON public.service_pricing(service_id);

CREATE INDEX IF NOT EXISTS idx_service_media_service
ON public.service_media(service_id);

CREATE INDEX IF NOT EXISTS idx_service_availability_service
ON public.service_availability(service_id);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE public.professional_services
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.service_packages
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.service_pricing
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.service_media
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.service_availability
ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- PUBLIC READ POLICY
-- ============================================================

CREATE POLICY "Public read approved professional services"
ON public.professional_services
FOR SELECT
TO anon, authenticated
USING (
    approval_status = 'approved'
    AND is_active = true

    AND EXISTS (
        SELECT 1
        FROM public.provider_profiles p
        WHERE p.id = provider_id
          AND p.verification_status = 'verified'
          AND p.is_active = true
    )

    AND EXISTS (
        SELECT 1
        FROM public.provider_activities pa
        WHERE pa.provider_id = provider_id
          AND pa.activity_category_id = professional_services.activity_category_id
          AND pa.status = 'approved'
    )

    AND EXISTS (
        SELECT 1
        FROM public.provider_activity_categories pac
        WHERE pac.id = activity_category_id
          AND pac.is_active = true
    )
);

CREATE POLICY "Public read service packages"
ON public.service_packages
FOR SELECT
TO anon, authenticated
USING (
    is_active = true
    AND EXISTS (
        SELECT 1
        FROM public.professional_services ps
        WHERE ps.id = service_id
    )
);

CREATE POLICY "Public read service pricing"
ON public.service_pricing
FOR SELECT
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.professional_services ps
        WHERE ps.id = service_id
    )
);

CREATE POLICY "Public read service media"
ON public.service_media
FOR SELECT
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.professional_services ps
        WHERE ps.id = service_id
    )
);

CREATE POLICY "Public read service availability"
ON public.service_availability
FOR SELECT
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.professional_services ps
        WHERE ps.id = service_id
    )
);

COMMIT;

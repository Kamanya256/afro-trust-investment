-- ============================================================
-- AFRO TRUST INVESTMENTS
-- BUSINESS DOCUMENTS & PRINTING — PHASE 1
-- ============================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.business_document_settings (
    provider_id uuid PRIMARY KEY
        REFERENCES public.provider_profiles(id)
        ON DELETE CASCADE,

    business_display_name text,
    logo_url text,
    address text,
    phone text,
    email text,
    website text,

    tax_identification_number text,
    payment_instructions text,
    footer_message text,

    primary_color text NOT NULL DEFAULT '#16845b',
    secondary_color text NOT NULL DEFAULT '#162238',

    default_currency text NOT NULL DEFAULT 'UGX'
        CHECK (default_currency ~ '^[A-Z]{3}$'),

    default_template text NOT NULL DEFAULT 'emerald',
    default_paper_size text NOT NULL DEFAULT 'A4',

    updated_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT business_document_default_paper_check
        CHECK (
            default_paper_size IN (
                'A4','A4_LANDSCAPE','A5','80MM','58MM'
            )
        )
);

CREATE TABLE IF NOT EXISTS public.business_document_templates (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    provider_id uuid
        REFERENCES public.provider_profiles(id)
        ON DELETE CASCADE,

    template_key text NOT NULL,
    display_name text NOT NULL,

    document_type text NOT NULL DEFAULT 'all',

    paper_size text NOT NULL DEFAULT 'A4',

    layout_config jsonb NOT NULL DEFAULT '{}'::jsonb,

    is_active boolean NOT NULL DEFAULT true,

    created_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT document_template_paper_check
        CHECK (
            paper_size IN (
                'A4','A4_LANDSCAPE','A5','80MM','58MM'
            )
        )
);

CREATE TABLE IF NOT EXISTS public.business_document_sequences (
    provider_id uuid NOT NULL
        REFERENCES public.provider_profiles(id)
        ON DELETE CASCADE,

    document_type text NOT NULL,
    document_year integer NOT NULL,

    last_number bigint NOT NULL DEFAULT 0
        CHECK (last_number >= 0),

    PRIMARY KEY (
        provider_id,
        document_type,
        document_year
    )
);

CREATE TABLE IF NOT EXISTS public.business_documents (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    provider_id uuid NOT NULL
        REFERENCES public.provider_profiles(id)
        ON DELETE RESTRICT,

    document_type text NOT NULL
        CHECK (
            document_type IN (
                'invoice',
                'proforma',
                'quotation',
                'receipt',
                'delivery_note',
                'purchase_order',
                'credit_note',
                'statement'
            )
        ),

    document_number text,

    status text NOT NULL DEFAULT 'draft'
        CHECK (
            status IN (
                'draft',
                'issued',
                'cancelled'
            )
        ),

    order_id uuid
        REFERENCES public.marketplace_orders(id)
        ON DELETE RESTRICT,

    quotation_id uuid
        REFERENCES public.marketplace_quotations(id)
        ON DELETE RESTRICT,

    payment_record_id uuid
        REFERENCES public.marketplace_payment_records(id)
        ON DELETE RESTRICT,

    related_document_id uuid
        REFERENCES public.business_documents(id)
        ON DELETE RESTRICT,

    customer_user_id uuid
        REFERENCES public.profiles(id)
        ON DELETE SET NULL,

    customer_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,

    supplier_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,

    document_snapshot jsonb,

    currency text NOT NULL DEFAULT 'UGX'
        CHECK (currency ~ '^[A-Z]{3}$'),

    subtotal numeric(18,2) NOT NULL DEFAULT 0,
    discount_amount numeric(18,2) NOT NULL DEFAULT 0,
    tax_amount numeric(18,2) NOT NULL DEFAULT 0,
    delivery_fee numeric(18,2) NOT NULL DEFAULT 0,
    additional_charges numeric(18,2) NOT NULL DEFAULT 0,

    total_amount numeric(18,2) GENERATED ALWAYS AS (
        subtotal
        - discount_amount
        + tax_amount
        + delivery_fee
        + additional_charges
    ) STORED,

    template_key text NOT NULL DEFAULT 'emerald',

    paper_size text NOT NULL DEFAULT 'A4'
        CHECK (
            paper_size IN (
                'A4','A4_LANDSCAPE','A5','80MM','58MM'
            )
        ),

    notes text,
    terms text,

    issued_at timestamptz,
    due_at timestamptz,

    cancelled_at timestamptz,
    cancellation_reason text,

    created_by uuid REFERENCES public.profiles(id),
    issued_by uuid REFERENCES public.profiles(id),

    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT business_document_total_nonnegative
        CHECK (
            subtotal - discount_amount
            + tax_amount + delivery_fee
            + additional_charges >= 0
        ),

    CONSTRAINT business_document_issued_details
        CHECK (
            status = 'draft'
            OR (
                document_number IS NOT NULL
                AND issued_at IS NOT NULL
                AND document_snapshot IS NOT NULL
            )
        ),

    CONSTRAINT business_receipt_requires_payment
        CHECK (
            document_type <> 'receipt'
            OR payment_record_id IS NOT NULL
        )
);

CREATE UNIQUE INDEX IF NOT EXISTS
    business_documents_provider_number_unique
ON public.business_documents (
    provider_id,
    document_number
)
WHERE document_number IS NOT NULL;

CREATE INDEX IF NOT EXISTS
    business_documents_provider_created_idx
ON public.business_documents (
    provider_id,
    created_at DESC
);

CREATE INDEX IF NOT EXISTS
    business_documents_order_idx
ON public.business_documents(order_id);

CREATE INDEX IF NOT EXISTS
    business_documents_payment_idx
ON public.business_documents(payment_record_id);

CREATE UNIQUE INDEX IF NOT EXISTS
    business_receipt_payment_unique
ON public.business_documents(payment_record_id)
WHERE document_type = 'receipt'
AND status <> 'cancelled';

CREATE TABLE IF NOT EXISTS public.business_document_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    document_id uuid NOT NULL
        REFERENCES public.business_documents(id)
        ON DELETE CASCADE,

    description text NOT NULL,

    quantity numeric(14,3) NOT NULL DEFAULT 1
        CHECK (quantity > 0),

    unit text DEFAULT 'item',

    unit_price numeric(18,2) NOT NULL DEFAULT 0
        CHECK (unit_price >= 0),

    line_total numeric(20,2) GENERATED ALWAYS AS (
        round(quantity * unit_price, 2)
    ) STORED,

    position integer NOT NULL DEFAULT 0,

    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS
    business_document_items_document_idx
ON public.business_document_items (
    document_id,
    position
);

CREATE TABLE IF NOT EXISTS public.business_document_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    document_id uuid NOT NULL
        REFERENCES public.business_documents(id)
        ON DELETE RESTRICT,

    actor_user_id uuid
        REFERENCES public.profiles(id),

    event_type text NOT NULL,

    details jsonb NOT NULL DEFAULT '{}'::jsonb,

    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS
    business_document_events_document_idx
ON public.business_document_events (
    document_id,
    created_at DESC
);

-- Access through the authenticated FastAPI backend.
-- The backend must independently authorize each supplier operation.

ALTER TABLE public.business_document_settings
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.business_document_templates
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.business_document_sequences
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.business_documents
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.business_document_items
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.business_document_events
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON
    public.business_document_settings,
    public.business_document_templates,
    public.business_document_sequences,
    public.business_documents,
    public.business_document_items,
    public.business_document_events
FROM anon, authenticated;

GRANT ALL ON
    public.business_document_settings,
    public.business_document_templates,
    public.business_document_sequences,
    public.business_documents,
    public.business_document_items,
    public.business_document_events
TO service_role;

COMMIT;

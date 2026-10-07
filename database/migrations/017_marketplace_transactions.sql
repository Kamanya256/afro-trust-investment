-- AFRO TRUST INVESTMENTS
-- MIGRATION 017: MARKETPLACE TRANSACTIONS
-- Private requests, quotations, orders and direct-payment records.

BEGIN;

CREATE TABLE IF NOT EXISTS public.marketplace_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_request_id uuid NOT NULL UNIQUE
        REFERENCES public.customer_requests(id) ON DELETE RESTRICT,
    customer_user_id uuid NOT NULL
        REFERENCES public.profiles(id) ON DELETE RESTRICT,
    target_provider_id uuid
        REFERENCES public.provider_profiles(id) ON DELETE RESTRICT,
    request_kind text NOT NULL
        CHECK (request_kind IN ('products','services','mixed')),
    status text NOT NULL DEFAULT 'draft'
        CHECK (status IN (
            'draft','submitted','quoting','quoted',
            'accepted','cancelled','closed'
        )),
    currency text NOT NULL DEFAULT 'UGX'
        CHECK (currency ~ '^[A-Z]{3}$'),
    needed_by date,
    delivery_notes text,
    administrative_unit_id bigint
        REFERENCES public.administrative_units(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, customer_user_id)
);

CREATE TABLE IF NOT EXISTS public.marketplace_request_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    marketplace_request_id uuid NOT NULL
        REFERENCES public.marketplace_requests(id) ON DELETE CASCADE,
    item_kind text NOT NULL
        CHECK (item_kind IN ('product','service')),
    product_id uuid REFERENCES public.products(id),
    professional_service_id uuid
        REFERENCES public.professional_services(id),
    description text NOT NULL
        CHECK (length(btrim(description)) > 0),
    quantity numeric(14,3) NOT NULL DEFAULT 1
        CHECK (quantity > 0),
    unit_id bigint REFERENCES public.product_units(id),
    created_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT request_item_exactly_one_target CHECK (
        (
            item_kind = 'product'
            AND product_id IS NOT NULL
            AND professional_service_id IS NULL
        )
        OR
        (
            item_kind = 'service'
            AND professional_service_id IS NOT NULL
            AND product_id IS NULL
        )
    ),

    UNIQUE (id, marketplace_request_id)
);

CREATE TABLE IF NOT EXISTS public.marketplace_quotations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    marketplace_request_id uuid NOT NULL
        REFERENCES public.marketplace_requests(id) ON DELETE RESTRICT,
    provider_id uuid NOT NULL
        REFERENCES public.provider_profiles(id) ON DELETE RESTRICT,
    quotation_number text UNIQUE,

    status text NOT NULL DEFAULT 'draft'
        CHECK (status IN (
            'draft','submitted','accepted',
            'declined','withdrawn','expired'
        )),

    currency text NOT NULL DEFAULT 'UGX'
        CHECK (currency ~ '^[A-Z]{3}$'),

    delivery_fee numeric(16,2) NOT NULL DEFAULT 0
        CHECK (delivery_fee >= 0),

    additional_charges numeric(16,2) NOT NULL DEFAULT 0
        CHECK (additional_charges >= 0),

    discount_amount numeric(16,2) NOT NULL DEFAULT 0
        CHECK (discount_amount >= 0),

    terms text,
    valid_until timestamptz,
    submitted_at timestamptz,
    accepted_at timestamptz,

    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),

    UNIQUE (id, marketplace_request_id),
    UNIQUE (id, provider_id),

    CONSTRAINT quotation_submission_timestamp CHECK (
        status NOT IN ('submitted','accepted')
        OR submitted_at IS NOT NULL
    ),

    CONSTRAINT quotation_acceptance_timestamp CHECK (
        status <> 'accepted'
        OR accepted_at IS NOT NULL
    )
);

CREATE TABLE IF NOT EXISTS public.marketplace_quotation_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    quotation_id uuid NOT NULL,
    marketplace_request_id uuid NOT NULL,
    request_item_id uuid NOT NULL,

    description text NOT NULL
        CHECK (length(btrim(description)) > 0),

    quantity numeric(14,3) NOT NULL
        CHECK (quantity > 0),

    unit_price numeric(16,2) NOT NULL
        CHECK (unit_price >= 0),

    line_total numeric(20,2)
        GENERATED ALWAYS AS (
            round(quantity * unit_price, 2)
        ) STORED,

    created_at timestamptz NOT NULL DEFAULT now(),

    FOREIGN KEY (quotation_id, marketplace_request_id)
        REFERENCES public.marketplace_quotations(
            id, marketplace_request_id
        ) ON DELETE CASCADE,

    FOREIGN KEY (request_item_id, marketplace_request_id)
        REFERENCES public.marketplace_request_items(
            id, marketplace_request_id
        ) ON DELETE RESTRICT,

    UNIQUE (quotation_id, request_item_id)
);

CREATE TABLE IF NOT EXISTS public.marketplace_orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    quotation_id uuid NOT NULL UNIQUE
        REFERENCES public.marketplace_quotations(id) ON DELETE RESTRICT,

    marketplace_request_id uuid NOT NULL,
    customer_user_id uuid NOT NULL,
    provider_id uuid NOT NULL,

    order_number text UNIQUE,

    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN (
            'pending','confirmed','in_progress',
            'ready','delivered','completed',
            'cancelled','disputed'
        )),

    currency text NOT NULL
        CHECK (currency ~ '^[A-Z]{3}$'),

    subtotal numeric(20,2) NOT NULL
        CHECK (subtotal >= 0),

    delivery_fee numeric(16,2) NOT NULL DEFAULT 0
        CHECK (delivery_fee >= 0),

    additional_charges numeric(16,2) NOT NULL DEFAULT 0
        CHECK (additional_charges >= 0),

    discount_amount numeric(16,2) NOT NULL DEFAULT 0
        CHECK (discount_amount >= 0),

    total_amount numeric(20,2)
        GENERATED ALWAYS AS (
            subtotal
            + delivery_fee
            + additional_charges
            - discount_amount
        ) STORED,

    payment_status text NOT NULL DEFAULT 'unreported'
        CHECK (payment_status IN (
            'unreported','reported','partially_confirmed',
            'confirmed','disputed','refunded'
        )),

    accepted_at timestamptz NOT NULL DEFAULT now(),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),

    FOREIGN KEY (quotation_id, marketplace_request_id)
        REFERENCES public.marketplace_quotations(
            id, marketplace_request_id
        ),

    FOREIGN KEY (quotation_id, provider_id)
        REFERENCES public.marketplace_quotations(
            id, provider_id
        ),

    FOREIGN KEY (marketplace_request_id, customer_user_id)
        REFERENCES public.marketplace_requests(
            id, customer_user_id
        ),

    CONSTRAINT order_nonnegative_total CHECK (
        subtotal + delivery_fee + additional_charges
        >= discount_amount
    )
);

CREATE TABLE IF NOT EXISTS public.marketplace_order_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    order_id uuid NOT NULL
        REFERENCES public.marketplace_orders(id) ON DELETE CASCADE,

    actor_user_id uuid
        REFERENCES public.profiles(id) ON DELETE SET NULL,

    event_type text NOT NULL
        CHECK (length(btrim(event_type)) > 0),

    old_status text,
    new_status text,
    notes text,

    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.marketplace_payment_records (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    order_id uuid NOT NULL
        REFERENCES public.marketplace_orders(id) ON DELETE RESTRICT,

    reported_by_user_id uuid
        REFERENCES public.profiles(id) ON DELETE SET NULL,

    confirmed_by_user_id uuid
        REFERENCES public.profiles(id) ON DELETE SET NULL,

    amount numeric(16,2) NOT NULL
        CHECK (amount > 0),

    currency text NOT NULL
        CHECK (currency ~ '^[A-Z]{3}$'),

    payment_method text NOT NULL
        CHECK (payment_method IN (
            'mobile_money','bank_transfer','cash','other'
        )),

    reference text,
    payment_date timestamptz,

    confirmation_status text NOT NULL DEFAULT 'reported'
        CHECK (confirmation_status IN (
            'reported','confirmed','disputed','rejected'
        )),

    confirmed_at timestamptz,
    notes text,

    created_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT payment_confirmation_details CHECK (
        confirmation_status <> 'confirmed'
        OR (
            confirmed_by_user_id IS NOT NULL
            AND confirmed_at IS NOT NULL
        )
    )
);


-- ORDER VALIDATION
-- An order requires an accepted quotation.
-- Totals must match the accepted quotation.

CREATE OR REPLACE FUNCTION public.validate_marketplace_order()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    q record;
    calculated_subtotal numeric(20,2);
BEGIN
    SELECT *
    INTO q
    FROM public.marketplace_quotations
    WHERE id = NEW.quotation_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Quotation does not exist';
    END IF;

    IF q.status <> 'accepted' OR q.accepted_at IS NULL THEN
        RAISE EXCEPTION 'Only accepted quotations can become orders';
    END IF;

    IF q.valid_until IS NOT NULL
       AND q.accepted_at > q.valid_until THEN
        RAISE EXCEPTION 'Quotation was accepted after expiry';
    END IF;

    IF NEW.marketplace_request_id <> q.marketplace_request_id
       OR NEW.provider_id <> q.provider_id THEN
        RAISE EXCEPTION 'Order and quotation relationships do not match';
    END IF;

    SELECT COALESCE(SUM(line_total), 0)
    INTO calculated_subtotal
    FROM public.marketplace_quotation_items
    WHERE quotation_id = NEW.quotation_id;

    IF NOT EXISTS (
        SELECT 1
        FROM public.marketplace_quotation_items
        WHERE quotation_id = NEW.quotation_id
    ) THEN
        RAISE EXCEPTION 'Cannot create an order from an empty quotation';
    END IF;

    IF NEW.subtotal <> calculated_subtotal
       OR NEW.delivery_fee <> q.delivery_fee
       OR NEW.additional_charges <> q.additional_charges
       OR NEW.discount_amount <> q.discount_amount
       OR NEW.currency <> q.currency THEN
        RAISE EXCEPTION 'Order amounts do not match accepted quotation';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validate_marketplace_order
BEFORE INSERT OR UPDATE OF
    quotation_id,
    marketplace_request_id,
    customer_user_id,
    provider_id,
    currency,
    subtotal,
    delivery_fee,
    additional_charges,
    discount_amount
ON public.marketplace_orders
FOR EACH ROW
EXECUTE FUNCTION public.validate_marketplace_order();


-- PROTECT ACCEPTED QUOTATIONS

CREATE OR REPLACE FUNCTION public.protect_marketplace_quotation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF TG_OP = 'UPDATE'
       AND OLD.status <> NEW.status THEN

        IF NOT (
            (OLD.status = 'draft'
             AND NEW.status IN ('submitted', 'withdrawn'))

            OR

            (OLD.status = 'submitted'
             AND NEW.status IN (
                 'accepted', 'declined', 'withdrawn', 'expired'
             ))
        ) THEN
            RAISE EXCEPTION
                'Invalid quotation status transition: % to %',
                OLD.status, NEW.status;
        END IF;
    END IF;

    IF TG_OP = 'UPDATE'
       AND OLD.status = 'submitted'
       AND NEW.status = 'accepted' THEN

        IF NOT EXISTS (
            SELECT 1
            FROM public.marketplace_quotation_items
            WHERE quotation_id = OLD.id
        ) THEN
            RAISE EXCEPTION
                'Cannot accept a quotation without items';
        END IF;

        IF NEW.valid_until IS NOT NULL
           AND NEW.valid_until < now() THEN
            RAISE EXCEPTION
                'Cannot accept an expired quotation';
        END IF;

        IF NEW.accepted_at IS NULL THEN
            RAISE EXCEPTION
                'Accepted quotation requires accepted_at';
        END IF;
    END IF;

    IF OLD.status = 'accepted' THEN
        IF TG_OP = 'DELETE' THEN
            RAISE EXCEPTION 'Accepted quotations cannot be deleted';
        END IF;

        IF NEW IS DISTINCT FROM OLD THEN
            RAISE EXCEPTION 'Accepted quotations cannot be modified';
        END IF;
    END IF;

    RETURN CASE
        WHEN TG_OP = 'DELETE' THEN OLD
        ELSE NEW
    END;
END;
$$;

CREATE TRIGGER trg_protect_marketplace_quotation
BEFORE UPDATE OR DELETE
ON public.marketplace_quotations
FOR EACH ROW
EXECUTE FUNCTION public.protect_marketplace_quotation();


CREATE OR REPLACE FUNCTION public.protect_marketplace_quotation_items()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    quotation_status text;
BEGIN
    IF TG_OP = 'INSERT' THEN
        SELECT status INTO quotation_status
        FROM public.marketplace_quotations
        WHERE id = NEW.quotation_id
        FOR UPDATE;

        IF quotation_status IS NULL THEN
            RAISE EXCEPTION 'Quotation not found';
        END IF;

        IF quotation_status <> 'draft' THEN
            RAISE EXCEPTION 'Quotation items can only be added to draft quotations';
        END IF;

        RETURN NEW;
    END IF;

    SELECT status INTO quotation_status
    FROM public.marketplace_quotations
    WHERE id = OLD.quotation_id
    FOR UPDATE;

    IF quotation_status <> 'draft' THEN
        RAISE EXCEPTION 'Only draft quotation items can be modified';
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF NEW.quotation_id <> OLD.quotation_id THEN
            RAISE EXCEPTION 'Quotation items cannot be moved between quotations';
        END IF;

        RETURN NEW;
    END IF;

    RETURN OLD;
END;
$$;

CREATE TRIGGER trg_protect_marketplace_quotation_items
BEFORE INSERT OR UPDATE OR DELETE
ON public.marketplace_quotation_items
FOR EACH ROW
EXECUTE FUNCTION public.protect_marketplace_quotation_items();

-- INDEXES

CREATE INDEX IF NOT EXISTS idx_marketplace_requests_customer
    ON public.marketplace_requests(customer_user_id);

CREATE INDEX IF NOT EXISTS idx_marketplace_requests_provider
    ON public.marketplace_requests(target_provider_id);

CREATE INDEX IF NOT EXISTS idx_marketplace_request_items_request
    ON public.marketplace_request_items(marketplace_request_id);

CREATE INDEX IF NOT EXISTS idx_marketplace_quotations_request
    ON public.marketplace_quotations(marketplace_request_id);

CREATE INDEX IF NOT EXISTS idx_marketplace_quotations_provider
    ON public.marketplace_quotations(provider_id);

CREATE INDEX IF NOT EXISTS idx_marketplace_quotation_items_quote
    ON public.marketplace_quotation_items(quotation_id);

CREATE INDEX IF NOT EXISTS idx_marketplace_orders_customer
    ON public.marketplace_orders(customer_user_id);

CREATE INDEX IF NOT EXISTS idx_marketplace_orders_provider
    ON public.marketplace_orders(provider_id);

CREATE INDEX IF NOT EXISTS idx_marketplace_order_events_order
    ON public.marketplace_order_events(order_id, created_at);

CREATE INDEX IF NOT EXISTS idx_marketplace_payment_records_order
    ON public.marketplace_payment_records(order_id);

-- ROW LEVEL SECURITY

ALTER TABLE public.marketplace_requests
    ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.marketplace_request_items
    ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.marketplace_quotations
    ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.marketplace_quotation_items
    ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.marketplace_orders
    ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.marketplace_order_events
    ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.marketplace_payment_records
    ENABLE ROW LEVEL SECURITY;

-- No public access policies are created.
-- All operations must be authorized through FastAPI.
-- Service-role access bypasses RLS.
-- Backend must enforce customer ownership, provider authorization,
-- quotation acceptance, correct totals and payment confirmation.

COMMIT;

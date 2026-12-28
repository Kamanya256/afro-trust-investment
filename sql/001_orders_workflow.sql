-- ============================================================
-- AFRO TRUST INVESTMENTS
-- SUPPLIER & CUSTOMER ORDER MANAGEMENT — PHASE 2
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. ORDER REVISIONS
-- ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.marketplace_order_revisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    order_id UUID NOT NULL
        REFERENCES public.marketplace_orders(id)
        ON DELETE CASCADE,

    proposed_by UUID NOT NULL,

    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected')),

    items JSONB NOT NULL,

    subtotal NUMERIC(14,2) NOT NULL
        CHECK (subtotal >= 0),

    delivery_fee NUMERIC(14,2) NOT NULL DEFAULT 0
        CHECK (delivery_fee >= 0),

    additional_charges NUMERIC(14,2) NOT NULL DEFAULT 0
        CHECK (additional_charges >= 0),

    discount_amount NUMERIC(14,2) NOT NULL DEFAULT 0
        CHECK (discount_amount >= 0),

    total_amount NUMERIC(14,2)
        GENERATED ALWAYS AS (
            subtotal
            + delivery_fee
            + additional_charges
            - discount_amount
        ) STORED,

    notes TEXT,
    decision_notes TEXT,

    decided_by UUID,
    decided_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT revision_total_positive
        CHECK (
            subtotal
            + delivery_fee
            + additional_charges
            - discount_amount >= 0
        )
);

CREATE UNIQUE INDEX IF NOT EXISTS
    one_pending_revision_per_order
ON public.marketplace_order_revisions(order_id)
WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS
    order_revisions_lookup
ON public.marketplace_order_revisions(
    order_id,
    created_at DESC
);

-- ------------------------------------------------------------
-- 2. ORDER DELIVERY MANAGEMENT
-- ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.marketplace_order_deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    order_id UUID NOT NULL
        REFERENCES public.marketplace_orders(id)
        ON DELETE CASCADE,

    method TEXT NOT NULL
        CHECK (
            method IN (
                'delivery',
                'collection',
                'service'
            )
        ),

    tracking_reference TEXT,
    notes TEXT,

    dispatched_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    customer_confirmed_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS
    order_deliveries_lookup
ON public.marketplace_order_deliveries(
    order_id,
    created_at DESC
);

-- ------------------------------------------------------------
-- 3. DATABASE SECURITY
-- ------------------------------------------------------------

ALTER TABLE public.marketplace_order_revisions
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.marketplace_order_deliveries
ENABLE ROW LEVEL SECURITY;

REVOKE ALL
ON public.marketplace_order_revisions
FROM anon, authenticated;

REVOKE ALL
ON public.marketplace_order_deliveries
FROM anon, authenticated;

GRANT ALL
ON public.marketplace_order_revisions
TO service_role;

GRANT ALL
ON public.marketplace_order_deliveries
TO service_role;

-- ------------------------------------------------------------
-- 4. SECURE ORDER MANAGEMENT FUNCTION
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.afro_order_action(
    p_actor_user_id UUID,
    p_order_id UUID,
    p_action TEXT,
    p_payload JSONB DEFAULT '{}'::JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    o public.marketplace_orders%ROWTYPE;
    r public.marketplace_order_revisions%ROWTYPE;

    v_supplier_user UUID;

    v_is_supplier BOOLEAN;
    v_is_customer BOOLEAN;

    v_new_status TEXT;
    v_event TEXT;

    v_note TEXT :=
        LEFT(COALESCE(p_payload->>'notes', ''), 2000);

    v_items JSONB;
    v_item JSONB;

    v_subtotal NUMERIC(14,2) := 0;
    v_delivery NUMERIC(14,2);
    v_additional NUMERIC(14,2);
    v_discount NUMERIC(14,2);

    v_qty NUMERIC;
    v_price NUMERIC;

    v_description TEXT;
    v_delivery_id UUID;

BEGIN

    -- --------------------------------------------------------
    -- VALIDATE ORDER
    -- --------------------------------------------------------

    IF p_actor_user_id IS NULL OR p_order_id IS NULL THEN
        RAISE EXCEPTION 'Actor and order required';
    END IF;

    SELECT *
    INTO o
    FROM public.marketplace_orders
    WHERE id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order not found';
    END IF;

    -- --------------------------------------------------------
    -- VERIFY SUPPLIER OWNERSHIP
    -- --------------------------------------------------------

    SELECT user_id
    INTO v_supplier_user
    FROM public.provider_profiles
    WHERE id = o.provider_id
      AND is_active = TRUE
      AND verification_status = 'verified';

    v_is_supplier :=
        v_supplier_user IS NOT NULL
        AND v_supplier_user = p_actor_user_id;

    v_is_customer :=
        o.customer_user_id = p_actor_user_id;

    IF NOT (v_is_supplier OR v_is_customer) THEN
        RAISE EXCEPTION 'Not authorized for this order';
    END IF;

    -- --------------------------------------------------------
    -- SUPPLIER CONFIRMS ORDER
    -- --------------------------------------------------------

    IF p_action = 'confirm' THEN

        IF NOT v_is_supplier OR o.status <> 'pending' THEN
            RAISE EXCEPTION
                'Only supplier may confirm pending order';
        END IF;

        IF EXISTS (
            SELECT 1
            FROM public.marketplace_order_revisions
            WHERE order_id = o.id
              AND status = 'pending'
        ) THEN
            RAISE EXCEPTION
                'Resolve revision first';
        END IF;

        v_new_status := 'confirmed';

    -- --------------------------------------------------------
    -- SUPPLIER DECLINES ORDER
    -- --------------------------------------------------------

    ELSIF p_action = 'decline' THEN

        IF NOT v_is_supplier OR o.status <> 'pending' THEN
            RAISE EXCEPTION
                'Only supplier may decline pending order';
        END IF;

        IF LENGTH(TRIM(v_note)) < 5 THEN
            RAISE EXCEPTION
                'Reason required';
        END IF;

        IF o.payment_status <> 'unreported' THEN
            RAISE EXCEPTION
                'Payment requires manual dispute/refund handling';
        END IF;

        IF EXISTS (
            SELECT 1
            FROM public.marketplace_order_revisions
            WHERE order_id = o.id
              AND status = 'pending'
        ) THEN
            RAISE EXCEPTION
                'Resolve revision first';
        END IF;

        v_new_status := 'cancelled';

    -- --------------------------------------------------------
    -- START ORDER PROCESSING
    -- --------------------------------------------------------

    ELSIF p_action = 'process' THEN

        IF NOT v_is_supplier
           OR o.status <> 'confirmed' THEN

            RAISE EXCEPTION
                'Order must be confirmed first';
        END IF;

        v_new_status := 'in_progress';

    -- --------------------------------------------------------
    -- MARK ORDER READY
    -- --------------------------------------------------------

    ELSIF p_action = 'ready' THEN

        IF NOT v_is_supplier
           OR o.status <> 'in_progress' THEN

            RAISE EXCEPTION
                'Order must be in progress';
        END IF;

        v_new_status := 'ready';

    -- --------------------------------------------------------
    -- DISPATCH ORDER OR START SERVICE
    -- --------------------------------------------------------

    ELSIF p_action = 'dispatch' THEN

        IF NOT v_is_supplier
           OR o.status <> 'ready' THEN

            RAISE EXCEPTION
                'Order must be ready';
        END IF;

        IF EXISTS (
            SELECT 1
            FROM public.marketplace_order_deliveries
            WHERE order_id = o.id
              AND dispatched_at IS NOT NULL
              AND delivered_at IS NULL
        ) THEN
            RAISE EXCEPTION
                'Delivery already dispatched';
        END IF;

        INSERT INTO public.marketplace_order_deliveries (
            order_id,
            method,
            tracking_reference,
            notes,
            dispatched_at
        )
        VALUES (
            o.id,

            CASE
                WHEN p_payload->>'method'
                     IN ('delivery', 'collection', 'service')
                THEN p_payload->>'method'
                ELSE 'delivery'
            END,

            LEFT(
                p_payload->>'tracking_reference',
                150
            ),

            v_note,
            NOW()
        )
        RETURNING id INTO v_delivery_id;

        v_event := 'order_dispatched';

    -- --------------------------------------------------------
    -- SUPPLIER MARKS DELIVERED
    -- --------------------------------------------------------

    ELSIF p_action = 'mark_delivered' THEN

        IF NOT v_is_supplier
           OR o.status <> 'ready' THEN

            RAISE EXCEPTION
                'Order must be ready';
        END IF;

        SELECT id
        INTO v_delivery_id
        FROM public.marketplace_order_deliveries
        WHERE order_id = o.id
          AND dispatched_at IS NOT NULL
          AND delivered_at IS NULL
        ORDER BY created_at DESC
        LIMIT 1
        FOR UPDATE;

        IF v_delivery_id IS NULL THEN
            RAISE EXCEPTION
                'Dispatch order first';
        END IF;

        UPDATE public.marketplace_order_deliveries
        SET delivered_at = NOW()
        WHERE id = v_delivery_id;

        v_new_status := 'delivered';

    -- --------------------------------------------------------
    -- CUSTOMER CONFIRMS RECEIPT
    -- --------------------------------------------------------

    ELSIF p_action = 'confirm_receipt' THEN

        IF NOT v_is_customer
           OR o.status <> 'delivered' THEN

            RAISE EXCEPTION
                'Only customer can confirm delivered order';
        END IF;

        UPDATE public.marketplace_order_deliveries
        SET customer_confirmed_at = NOW()
        WHERE id = (
            SELECT id
            FROM public.marketplace_order_deliveries
            WHERE order_id = o.id
              AND delivered_at IS NOT NULL
            ORDER BY created_at DESC
            LIMIT 1
        );

        v_new_status := 'completed';

    -- --------------------------------------------------------
    -- CUSTOMER RAISES DISPUTE
    -- --------------------------------------------------------

    ELSIF p_action = 'dispute' THEN

        IF NOT v_is_customer
           OR o.status NOT IN (
               'pending',
               'confirmed',
               'in_progress',
               'ready',
               'delivered'
           ) THEN

            RAISE EXCEPTION
                'Cannot dispute this order';
        END IF;

        IF LENGTH(TRIM(v_note)) < 5 THEN
            RAISE EXCEPTION
                'Dispute reason required';
        END IF;

        v_new_status := 'disputed';

    -- --------------------------------------------------------
    -- SUPPLIER PROPOSES ORDER REVISION
    -- --------------------------------------------------------

    ELSIF p_action = 'propose_revision' THEN

        IF NOT v_is_supplier
           OR o.status <> 'pending' THEN

            RAISE EXCEPTION
                'Revisions require a pending order';
        END IF;

        IF EXISTS (
            SELECT 1
            FROM public.marketplace_order_revisions
            WHERE order_id = o.id
              AND status = 'pending'
        ) THEN

            RAISE EXCEPTION
                'Pending revision already exists';
        END IF;

        IF o.payment_status <> 'unreported' THEN
            RAISE EXCEPTION
                'Cannot revise financial terms after payment reporting';
        END IF;

        v_items := p_payload->'items';

        IF JSONB_TYPEOF(v_items) <> 'array'
           OR JSONB_ARRAY_LENGTH(v_items)
              NOT BETWEEN 1 AND 100 THEN

            RAISE EXCEPTION
                'Provide 1-100 items';
        END IF;

        FOR v_item IN
            SELECT value
            FROM JSONB_ARRAY_ELEMENTS(v_items)
        LOOP

            v_description :=
                TRIM(COALESCE(
                    v_item->>'description',
                    ''
                ));

            IF LENGTH(v_description)
               NOT BETWEEN 2 AND 500 THEN

                RAISE EXCEPTION
                    'Invalid item description';
            END IF;

            v_qty :=
                (v_item->>'quantity')::NUMERIC;

            v_price :=
                (v_item->>'unit_price')::NUMERIC;

            IF v_qty <= 0
               OR v_qty > 1000000
               OR v_price < 0
               OR v_price > 100000000000 THEN

                RAISE EXCEPTION
                    'Invalid quantity or price';
            END IF;

            v_subtotal :=
                v_subtotal + ROUND(v_qty * v_price, 2);

        END LOOP;

        v_delivery :=
            COALESCE(
                (p_payload->>'delivery_fee')::NUMERIC,
                o.delivery_fee,
                0
            );

        v_additional :=
            COALESCE(
                (p_payload->>'additional_charges')::NUMERIC,
                o.additional_charges,
                0
            );

        v_discount :=
            COALESCE(
                (p_payload->>'discount_amount')::NUMERIC,
                o.discount_amount,
                0
            );

        IF v_delivery < 0
           OR v_additional < 0
           OR v_discount < 0
           OR v_subtotal
              + v_delivery
              + v_additional
              - v_discount < 0 THEN

            RAISE EXCEPTION
                'Invalid charges';
        END IF;

        INSERT INTO public.marketplace_order_revisions (
            order_id,
            proposed_by,
            items,
            subtotal,
            delivery_fee,
            additional_charges,
            discount_amount,
            notes
        )
        VALUES (
            o.id,
            p_actor_user_id,
            v_items,
            v_subtotal,
            v_delivery,
            v_additional,
            v_discount,
            v_note
        );

        v_event := 'revision_proposed';

    -- --------------------------------------------------------
    -- CUSTOMER APPROVES OR REJECTS REVISION
    -- --------------------------------------------------------

    ELSIF p_action IN (
        'approve_revision',
        'reject_revision'
    ) THEN

        IF NOT v_is_customer
           OR o.status <> 'pending' THEN

            RAISE EXCEPTION
                'Only customer can decide pending revision';
        END IF;

        SELECT *
        INTO r
        FROM public.marketplace_order_revisions
        WHERE order_id = o.id
          AND status = 'pending'
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION
                'No pending revision';
        END IF;

        IF p_action = 'approve_revision' THEN

            UPDATE public.marketplace_orders
            SET
                subtotal = r.subtotal,
                delivery_fee = r.delivery_fee,
                additional_charges = r.additional_charges,
                discount_amount = r.discount_amount,
                updated_at = NOW()
            WHERE id = o.id;

            UPDATE public.marketplace_order_revisions
            SET
                status = 'approved',
                decided_by = p_actor_user_id,
                decided_at = NOW(),
                decision_notes = v_note
            WHERE id = r.id;

            v_event := 'revision_approved';

        ELSE

            UPDATE public.marketplace_order_revisions
            SET
                status = 'rejected',
                decided_by = p_actor_user_id,
                decided_at = NOW(),
                decision_notes = v_note
            WHERE id = r.id;

            v_event := 'revision_rejected';

        END IF;

    ELSE

        RAISE EXCEPTION
            'Unsupported action';

    END IF;

    -- --------------------------------------------------------
    -- UPDATE ORDER STATUS
    -- --------------------------------------------------------

    IF v_new_status IS NOT NULL THEN

        UPDATE public.marketplace_orders
        SET
            status = v_new_status,
            updated_at = NOW()
        WHERE id = o.id;

        v_event := p_action;

    END IF;

    -- --------------------------------------------------------
    -- RECORD ORDER HISTORY
    -- --------------------------------------------------------

    INSERT INTO public.marketplace_order_events (
        order_id,
        actor_user_id,
        event_type,
        old_status,
        new_status,
        notes
    )
    VALUES (
        o.id,
        p_actor_user_id,
        v_event,
        o.status,
        COALESCE(v_new_status, o.status),
        NULLIF(v_note, '')
    );

    RETURN JSONB_BUILD_OBJECT(
        'success', TRUE,
        'action', p_action,
        'status', COALESCE(v_new_status, o.status),
        'order_id', o.id
    );

END;
$$;

-- ------------------------------------------------------------
-- 5. RESTRICT FUNCTION EXECUTION
-- ------------------------------------------------------------

REVOKE ALL
ON FUNCTION public.afro_order_action(
    UUID,
    UUID,
    TEXT,
    JSONB
)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE
ON FUNCTION public.afro_order_action(
    UUID,
    UUID,
    TEXT,
    JSONB
)
TO service_role;

COMMIT;

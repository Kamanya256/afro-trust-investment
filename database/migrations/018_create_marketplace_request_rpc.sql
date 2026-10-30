
cd ~/Desktop/afro-trust-investments

nano database/migrations/018_create_marketplace_request_rpc.sql-- Migration 018: Atomic marketplace request creation
-- Requires migrations 013–017.

BEGIN;

CREATE OR REPLACE FUNCTION public.create_marketplace_request(
    p_customer_user_id uuid,
    p_request_type text,
    p_subject text,
    p_message text,
    p_contact_method text,
    p_request_kind text,
    p_target_provider_id uuid,
    p_items jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_customer_request_id uuid;
    v_marketplace_request_id uuid;
    v_item jsonb;
    v_item_kind text;
    v_product_id uuid;
    v_servicecd ~/Desktop/afro-trust-investments

nano database/migrations/018_create_marketplace_request_rpc.sql-- Migration 018: Atomic marketplace request creation
-- Requires migrations 013–017.

BEGIN;

CREATE OR REPLACE FUNCTION public.create_marketplace_request(
    p_customer_user_id uuid,
    p_request_type text,
    p_subject text,
    p_message text,
    p_contact_method text,
    p_request_kind text,

_id uuid;
    v_quantity numeric;
    v_has_product boolean := false;
    v_has_service boolean := false;
BEGIN
    IF p_request_type IS NULL OR p_request_type NOT IN (
        'construction', 'materials', 'architecture', 'surveying',
        'valuation', 'title_processing', 'property_management',
        'inspection', 'other'
    ) THEN
        RAISE EXCEPTION 'Invalid marketplace request type';
    END IF;

    IF p_request_kind IS NULL
       OR p_request_kind NOT IN ('products', 'services', 'mixed') THEN
        RAISE EXCEPTION 'Invalid marketplace request kind';
    END IF;

    IF p_contact_method IS NULL
       OR p_contact_method NOT IN ('phone', 'whatsapp', 'email') THEN
        RAISE EXCEPTION 'Invalid contact method';
    END IF;

    IF p_subject IS NULL
       OR length(btrim(p_subject)) < 2
       OR length(p_subject) > 200
       OR p_message IS NULL
       OR length(btrim(p_message)) < 2
       OR length(p_message) > 5000 THEN
        RAISE EXCEPTION 'Invalid subject or message';
    END IF;

    IF p_items IS NULL
       OR jsonb_typeof(p_items) <> 'array' THEN
        RAISE EXCEPTION 'Request items must be an array';
    END IF;

    IF jsonb_array_length(p_items) < 1
       OR jsonb_array_length(p_items) > 50 THEN
        RAISE EXCEPTION 'Provide between 1 and 50 request items';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = p_customer_user_id
          AND role = 'customer'
          AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Active customer account required';
    END IF;

    IF p_target_provider_id IS NOT NULL
       AND NOT EXISTS (
           SELECT 1
           FROM public.provider_profiles
           WHERE id = p_target_provider_id
             AND verification_status = 'verified'
             AND is_active = true
       ) THEN
        RAISE EXCEPTION 'Selected provider is unavailable';
    END IF;

    -- Validate every item before creating any request records.
    FOR v_item IN
        SELECT value FROM jsonb_array_elements(p_items)
    LOOP
        IF jsonb_typeof(v_item) <> 'object' THEN
            RAISE EXCEPTION 'Each request item must be an object';
        END IF;

        v_item_kind := v_item->>'item_kind';

        IF v_item_kind IS NULL
           OR v_item_kind NOT IN ('product', 'service') THEN
            RAISE EXCEPTION 'Invalid request item kind';
        END IF;

        IF v_item_kind = 'product' THEN
            v_has_product := true;
        ELSE
            v_has_service := true;
        END IF;

        IF p_request_kind = 'products'
           AND v_item_kind <> 'product' THEN
            RAISE EXCEPTION 'Product requests must contain only products';
        END IF;

        IF p_request_kind = 'services'
           AND v_item_kind <> 'service' THEN
            RAISE EXCEPTION 'Service requests must contain only services';
        END IF;

        IF v_item->>'description' IS NULL
           OR length(btrim(v_item->>'description')) < 2
           OR length(v_item->>'description') > 2000 THEN
            RAISE EXCEPTION 'Invalid request item description';
        END IF;

        v_product_id := NULL;
        v_service_id := NULL;

        IF v_item_kind = 'product' THEN
            v_product_id := NULLIF(v_item->>'product_id', '')::uuid;

            IF v_product_id IS NULL OR NOT EXISTS (
                SELECT 1
                FROM public.products
                WHERE id = v_product_id
                  AND is_active = true
            ) THEN
                RAISE EXCEPTION 'Requested product is unavailable';
            END IF;

        ELSE
            v_service_id :=
                NULLIF(v_item->>'professional_service_id', '')::uuid;

            IF v_service_id IS NULL OR NOT EXISTS (
                SELECT 1
                FROM public.professional_services s
                JOIN public.provider_profiles p
                  ON p.id = s.provider_id
                WHERE s.id = v_service_id
                  AND s.is_active = true
                  AND s.approval_status = 'approved'
                  AND p.is_active = true
                  AND p.verification_status = 'verified'
                  AND (
                      p_target_provider_id IS NULL
                      OR s.provider_id = p_target_provider_id
                  )
            ) THEN
                RAISE EXCEPTION 'Requested professional service is unavailable';
            END IF;
        END IF;

        v_quantity :=
            COALESCE(NULLIF(v_item->>'quantity', '')::numeric, 1);

        IF v_quantity <= 0
           OR v_quantity > 1000000
           OR v_quantity <> round(v_quantity, 3) THEN
            RAISE EXCEPTION 'Invalid item quantity';
        END IF;
    END LOOP;

    IF p_request_kind = 'mixed'
       AND NOT (v_has_product AND v_has_service) THEN
        RAISE EXCEPTION 'Mixed requests require products and services';
    END IF;

    INSERT INTO public.customer_requests (
        customer_user_id,
        request_type,
        subject,
        message,
        preferred_contact_method,
        status
    )
    VALUES (
        p_customer_user_id,
        p_request_type,
        btrim(p_subject),
        btrim(p_message),
        p_contact_method,
        'new'
    )
    RETURNING id INTO v_customer_request_id;

    INSERT INTO public.marketplace_requests (
        customer_request_id,
        customer_user_id,
        target_provider_id,
        request_kind,
        status
    )
    VALUES (
        v_customer_request_id,
        p_customer_user_id,
        p_target_provider_id,
        p_request_kind,
        'submitted'
    )
    RETURNING id INTO v_marketplace_request_id;

    FOR v_item IN
        SELECT value FROM jsonb_array_elements(p_items)
    LOOP
        v_item_kind := v_item->>'item_kind';

        INSERT INTO public.marketplace_request_items (
            marketplace_request_id,
            item_kind,
            product_id,
            professional_service_id,
            description,
            quantity
        )
        VALUES (
            v_marketplace_request_id,
            v_item_kind,
            CASE WHEN v_item_kind = 'product'
                THEN (v_item->>'product_id')::uuid
                ELSE NULL
            END,
            CASE WHEN v_item_kind = 'service'
                THEN (v_item->>'professional_service_id')::uuid
                ELSE NULL
            END,
            btrim(v_item->>'description'),
            COALESCE(NULLIF(v_item->>'quantity', '')::numeric, 1)
        );
    END LOOP;

    RETURN v_marketplace_request_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_marketplace_request(
    uuid, text, text, text, text, text, uuid, jsonb
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_marketplace_request(
    uuid, text, text, text, text, text, uuid, jsonb
) TO service_role;

COMMIT;


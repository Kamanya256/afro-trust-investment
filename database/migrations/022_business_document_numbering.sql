-- AFRO TRUST INVESTMENTS
-- Business document numbering

BEGIN;

CREATE OR REPLACE FUNCTION public.next_business_document_number(
    p_provider_id uuid,
    p_document_type text,
    p_document_year integer
)
RETURNS text
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_number bigint;
    v_prefix text;
BEGIN
    IF p_document_year < 2000 OR p_document_year > 9999 THEN
        RAISE EXCEPTION 'Invalid document year';
    END IF;

    v_prefix := CASE p_document_type
        WHEN 'invoice' THEN 'INV'
        WHEN 'receipt' THEN 'RCT'
        WHEN 'quotation' THEN 'QUO'
        WHEN 'proforma' THEN 'PRO'
        WHEN 'delivery_note' THEN 'DLV'
        WHEN 'purchase_order' THEN 'PO'
        WHEN 'credit_note' THEN 'CRN'
        WHEN 'statement' THEN 'STM'
        ELSE NULL
    END;

    IF v_prefix IS NULL THEN
        RAISE EXCEPTION 'Unsupported document type';
    END IF;

    INSERT INTO public.business_document_sequences (
        provider_id,
        document_type,
        document_year,
        last_number
    )
    VALUES (
        p_provider_id,
        p_document_type,
        p_document_year,
        1
    )
    ON CONFLICT (
        provider_id,
        document_type,
        document_year
    )
    DO UPDATE SET
        last_number =
            public.business_document_sequences.last_number + 1
    RETURNING last_number INTO v_number;

    RETURN
        v_prefix || '-' ||
        p_document_year::text || '-' ||
        lpad(v_number::text, 6, '0');
END;
$$;

REVOKE ALL
ON FUNCTION public.next_business_document_number(
    uuid, text, integer
)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE
ON FUNCTION public.next_business_document_number(
    uuid, text, integer
)
TO service_role;

COMMIT;

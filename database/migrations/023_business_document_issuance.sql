-- Afro Trust Investments — secure issuance foundation (revised 2026-10-31)
-- Run after migrations 021 and 022.
BEGIN;

-- Existing issued documents must remain immutable, including line items.
CREATE OR REPLACE FUNCTION public.guard_business_document_changes()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'draft' THEN RAISE EXCEPTION 'Issued documents cannot be deleted'; END IF;
    RETURN OLD;
  END IF;
  IF OLD.status <> 'draft' THEN
    IF current_setting('app.business_document_cancelling', true) = 'yes'
       AND NEW.status = 'cancelled' AND OLD.status = 'issued'
       AND NEW.cancelled_at IS NOT NULL
       AND NULLIF(btrim(NEW.cancellation_reason), '') IS NOT NULL
       AND (to_jsonb(NEW) - 'status' - 'cancelled_at' - 'cancellation_reason' - 'updated_at')
         = (to_jsonb(OLD) - 'status' - 'cancelled_at' - 'cancellation_reason' - 'updated_at') THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Issued/cancelled document is immutable';
  END IF;
  IF NEW.status <> 'draft' AND current_setting('app.business_document_issuing', true) IS DISTINCT FROM 'yes' THEN
    RAISE EXCEPTION 'Use issue_business_document to issue documents';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_guard_business_document_changes ON public.business_documents;
CREATE TRIGGER trg_guard_business_document_changes BEFORE UPDATE OR DELETE ON public.business_documents
FOR EACH ROW EXECUTE FUNCTION public.guard_business_document_changes();

CREATE OR REPLACE FUNCTION public.guard_business_document_items()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE v_document_id uuid; v_status text;
BEGIN
  v_document_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.document_id ELSE NEW.document_id END;
  SELECT status INTO v_status FROM public.business_documents WHERE id = v_document_id FOR UPDATE;
  IF v_status IS DISTINCT FROM 'draft' THEN RAISE EXCEPTION 'Items of issued documents cannot change'; END IF;
  IF TG_OP = 'UPDATE' AND NEW.document_id <> OLD.document_id THEN
    RAISE EXCEPTION 'Moving items between documents is not allowed';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_guard_business_document_items ON public.business_document_items;
CREATE TRIGGER trg_guard_business_document_items BEFORE INSERT OR UPDATE OR DELETE ON public.business_document_items
FOR EACH ROW EXECUTE FUNCTION public.guard_business_document_items();

CREATE OR REPLACE FUNCTION public.issue_business_document(p_document_id uuid, p_actor_user_id uuid)
RETURNS public.business_documents
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  d public.business_documents%ROWTYPE;
  o public.marketplace_orders%ROWTYPE;
  q public.marketplace_quotations%ROWTYPE;
  p public.marketplace_payment_records%ROWTYPE;
  v_subtotal numeric(18,2);
  v_number text;
  v_snapshot jsonb;
  v_effective_items jsonb;
  v_document_items jsonb;
  v_expected_subtotal numeric(18,2);
  v_revision public.marketplace_order_revisions%ROWTYPE;
  v_expected_count integer;
  v_actual_count integer;
BEGIN
  SELECT * INTO d FROM public.business_documents WHERE id = p_document_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Document not found'; END IF;
  IF d.status <> 'draft' THEN RAISE EXCEPTION 'Only draft documents can be issued'; END IF;
  IF p_actor_user_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.provider_profiles
    WHERE id = d.provider_id AND user_id = p_actor_user_id
      AND is_active = true AND verification_status = 'verified'
  ) THEN RAISE EXCEPTION 'Actor is not the verified supplier owner'; END IF;
  IF d.document_type NOT IN ('invoice','proforma','quotation','delivery_note','receipt') THEN
    RAISE EXCEPTION 'Document type is not enabled for issuance yet';
  END IF;
  IF d.order_id IS NOT NULL THEN
    SELECT * INTO o FROM public.marketplace_orders WHERE id = d.order_id;
    IF NOT FOUND OR o.provider_id <> d.provider_id OR o.currency <> d.currency THEN
      RAISE EXCEPTION 'Order does not belong to supplier or currency differs';
    END IF;
  END IF;
  IF d.quotation_id IS NOT NULL THEN
    SELECT * INTO q FROM public.marketplace_quotations WHERE id = d.quotation_id;
    IF NOT FOUND OR q.provider_id <> d.provider_id OR q.currency <> d.currency THEN
      RAISE EXCEPTION 'Quotation does not belong to supplier or currency differs';
    END IF;
    IF d.order_id IS NOT NULL AND o.quotation_id <> d.quotation_id THEN
      RAISE EXCEPTION 'Quotation does not match linked order';
    END IF;
  END IF;
  -- The source order is authoritative after revision approval.
  -- Compare both amounts and the actual line-item multiset; item ordering is irrelevant.
  IF d.order_id IS NOT NULL AND d.document_type IN ('invoice','proforma','delivery_note') THEN
    IF o.status IN ('cancelled','disputed') THEN
      RAISE EXCEPTION 'Cannot issue document for cancelled/disputed order';
    END IF;
    IF d.subtotal <> o.subtotal OR d.delivery_fee <> o.delivery_fee
       OR d.additional_charges <> o.additional_charges
       OR d.discount_amount <> o.discount_amount
       OR d.tax_amount <> 0 OR d.total_amount <> o.total_amount THEN
      RAISE EXCEPTION 'Document amounts differ from approved order';
    END IF;
    SELECT * INTO v_revision FROM public.marketplace_order_revisions
      WHERE order_id = o.id AND status = 'approved'
      ORDER BY decided_at DESC NULLS LAST, created_at DESC, id DESC LIMIT 1;
    IF FOUND THEN
      SELECT count(*), coalesce(jsonb_agg(jsonb_build_object(
        'description', btrim(x->>'description'),
        'quantity', (x->>'quantity')::numeric,
        'unit_price', (x->>'unit_price')::numeric
      ) ORDER BY btrim(x->>'description'), (x->>'quantity')::numeric,
        (x->>'unit_price')::numeric), '[]'::jsonb)
      INTO v_expected_count, v_effective_items
      FROM jsonb_array_elements(v_revision.items) x;
    ELSE
      SELECT count(*), coalesce(jsonb_agg(jsonb_build_object(
        'description', btrim(i.description), 'quantity', i.quantity,
        'unit_price', i.unit_price
      ) ORDER BY btrim(i.description), i.quantity, i.unit_price), '[]'::jsonb)
      INTO v_expected_count, v_effective_items
      FROM public.marketplace_quotation_items i WHERE i.quotation_id = o.quotation_id;
    END IF;
    SELECT count(*), coalesce(jsonb_agg(jsonb_build_object(
      'description', btrim(i.description), 'quantity', i.quantity,
      'unit_price', i.unit_price
    ) ORDER BY btrim(i.description), i.quantity, i.unit_price), '[]'::jsonb)
    INTO v_actual_count, v_document_items
    FROM public.business_document_items i WHERE i.document_id = d.id;
    IF v_expected_count <> v_actual_count OR v_effective_items <> v_document_items THEN
      RAISE EXCEPTION 'Document items differ from approved order items';
    END IF;
  END IF;
  IF d.document_type = 'receipt' THEN
    IF d.payment_record_id IS NULL OR d.order_id IS NULL THEN
      RAISE EXCEPTION 'Receipt requires a linked payment and order';
    END IF;
    SELECT * INTO p FROM public.marketplace_payment_records WHERE id = d.payment_record_id FOR UPDATE;
    IF NOT FOUND OR p.order_id <> d.order_id OR p.currency <> d.currency
       OR p.confirmation_status <> 'confirmed' OR p.confirmed_at IS NULL THEN
      RAISE EXCEPTION 'Receipt requires a confirmed payment on the linked order';
    END IF;
    IF d.total_amount <> p.amount THEN
      RAISE EXCEPTION 'Receipt total must equal the confirmed payment amount';
    END IF;
  ELSIF d.payment_record_id IS NOT NULL THEN
    RAISE EXCEPTION 'Payment links are reserved for receipts';
  END IF;
  IF d.document_type = 'quotation' AND d.quotation_id IS NULL THEN
    RAISE EXCEPTION 'Quotation document requires a quotation';
  END IF;
  IF d.document_type <> 'receipt' AND d.order_id IS NULL AND d.quotation_id IS NULL THEN
    RAISE EXCEPTION 'Document must reference an existing order or quotation';
  END IF;
  SELECT coalesce(sum(line_total),0) INTO v_subtotal
    FROM public.business_document_items WHERE document_id = d.id;
  IF v_subtotal <> d.subtotal THEN
    RAISE EXCEPTION 'Document subtotal does not match its line items';
  END IF;
  IF d.document_type <> 'receipt' AND NOT EXISTS (
    SELECT 1 FROM public.business_document_items WHERE document_id = d.id
  ) THEN RAISE EXCEPTION 'At least one document item is required'; END IF;
  IF d.total_amount <= 0 THEN RAISE EXCEPTION 'Document total must be positive'; END IF;
  IF d.document_type = 'receipt' AND EXISTS (
    SELECT 1 FROM public.business_documents
    WHERE payment_record_id = d.payment_record_id AND document_type = 'receipt'
      AND status = 'issued' AND id <> d.id
  ) THEN RAISE EXCEPTION 'Receipt already issued for this payment'; END IF;
  v_number := public.next_business_document_number(d.provider_id, d.document_type,
                                                     extract(year from now())::integer);
  v_snapshot := jsonb_build_object(
    'document_number',v_number, 'document_type',d.document_type,
    'provider_id',d.provider_id, 'order_id',d.order_id,
    'quotation_id',d.quotation_id, 'payment_record_id',d.payment_record_id,
    'supplier',d.supplier_snapshot, 'customer',d.customer_snapshot,
    'currency',d.currency, 'subtotal',d.subtotal,
    'discount_amount',d.discount_amount,'tax_amount',d.tax_amount,
    'delivery_fee',d.delivery_fee,'additional_charges',d.additional_charges,
    'total_amount',d.total_amount,'template_key',d.template_key,
    'paper_size',d.paper_size,'notes',d.notes,'terms',d.terms,
    'issued_at',now(),
    'items',coalesce((SELECT jsonb_agg(jsonb_build_object(
      'description',i.description,'quantity',i.quantity,'unit',i.unit,
      'unit_price',i.unit_price,'line_total',i.line_total,'position',i.position
    ) ORDER BY i.position,i.id) FROM public.business_document_items i
    WHERE i.document_id = d.id),'[]'::jsonb)
  );
  PERFORM set_config('app.business_document_issuing','yes',true);
  UPDATE public.business_documents SET status='issued',document_number=v_number,
    issued_at=now(),issued_by=p_actor_user_id,document_snapshot=v_snapshot,
    updated_at=now() WHERE id=d.id RETURNING * INTO d;
  PERFORM set_config('app.business_document_issuing','no',true);
  INSERT INTO public.business_document_events(document_id,actor_user_id,event_type,details)
    VALUES(d.id,p_actor_user_id,'issued',jsonb_build_object('document_number',v_number));
  RETURN d;
END;
$$;
REVOKE ALL ON FUNCTION public.issue_business_document(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.issue_business_document(uuid,uuid) TO service_role;

-- Cancellation is a recorded status transition; the issued snapshot is retained.
CREATE OR REPLACE FUNCTION public.cancel_business_document(
  p_document_id uuid, p_actor_user_id uuid, p_reason text
) RETURNS public.business_documents
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE d public.business_documents%ROWTYPE;
BEGIN
  IF p_actor_user_id IS NULL OR length(btrim(coalesce(p_reason,''))) < 5
     OR length(p_reason) > 1000 THEN
    RAISE EXCEPTION 'Authorized actor and cancellation reason (5-1000 chars) required';
  END IF;
  SELECT * INTO d FROM public.business_documents WHERE id = p_document_id FOR UPDATE;
  IF NOT FOUND OR d.status <> 'issued' THEN
    RAISE EXCEPTION 'Only issued documents may be cancelled';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.provider_profiles
    WHERE id = d.provider_id AND user_id = p_actor_user_id
      AND is_active = true AND verification_status = 'verified') THEN
    RAISE EXCEPTION 'Actor is not the verified supplier owner';
  END IF;
  PERFORM set_config('app.business_document_cancelling','yes',true);
  UPDATE public.business_documents SET status='cancelled', cancelled_at=now(),
    cancellation_reason=btrim(p_reason), updated_at=now()
    WHERE id = p_document_id RETURNING * INTO d;
  PERFORM set_config('app.business_document_cancelling','no',true);
  INSERT INTO public.business_document_events(document_id,actor_user_id,event_type,details)
    VALUES(d.id,p_actor_user_id,'cancelled',jsonb_build_object('reason',btrim(p_reason)));
  RETURN d;
END;
$$;
REVOKE ALL ON FUNCTION public.cancel_business_document(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_business_document(uuid,uuid,text) TO service_role;
COMMIT;

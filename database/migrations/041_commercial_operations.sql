BEGIN;
CREATE TABLE IF NOT EXISTS public.at_commercial_settings (
 id integer PRIMARY KEY CHECK(id=1), commission_percent numeric(5,2) NOT NULL CHECK(commission_percent BETWEEN 0 AND 100), updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.at_commercial_settings VALUES(1,0,now()) ON CONFLICT DO NOTHING;
ALTER TABLE public.at_commercial_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.at_commercial_settings FROM PUBLIC,anon,authenticated;
GRANT SELECT,UPDATE ON public.at_commercial_settings TO service_role;
CREATE OR REPLACE FUNCTION public.at_marketplace_notice() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE customer uuid; provider uuid; recipient uuid; event_name text; title_text text; message_text text; link text; event_key text;
BEGIN
 IF TG_TABLE_NAME='marketplace_quotations' THEN
   IF TG_OP='INSERT' THEN IF NEW.status <> 'submitted' THEN RETURN NEW; END IF;
   ELSIF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
   IF NEW.status NOT IN ('submitted','accepted','rejected','declined') THEN RETURN NEW; END IF;
   SELECT customer_user_id INTO customer FROM public.marketplace_requests WHERE id=NEW.marketplace_request_id;
   SELECT user_id INTO provider FROM public.provider_profiles WHERE id=NEW.provider_id;
   recipient:=CASE WHEN NEW.status='submitted' THEN customer ELSE provider END;
   title_text:='Marketplace quotation'; message_text:='Quotation status: '||NEW.status;
   link:=CASE WHEN recipient=customer THEN '/customer/quotations' ELSE '/supplier/quotations' END;
   event_name:='quotation_'||NEW.status;
 ELSE
   IF TG_OP='UPDATE' THEN IF NEW.status IS NOT DISTINCT FROM OLD.status AND NEW.payment_status IS NOT DISTINCT FROM OLD.payment_status THEN RETURN NEW; END IF; END IF;
   customer:=NEW.customer_user_id;
   SELECT user_id INTO provider FROM public.provider_profiles WHERE id=NEW.provider_id;
   title_text:='Marketplace order'; message_text:='Order status: '||NEW.status||'. Payment: '||NEW.payment_status;
   event_name:='order_update';
 END IF;
 event_key:=TG_TABLE_NAME||':'||NEW.id::text||':'||gen_random_uuid()::text;
 IF TG_TABLE_NAME='marketplace_orders' THEN
   IF customer IS NOT NULL THEN PERFORM public.at_create_notification(customer,'orders',event_name,title_text,message_text,'order',NEW.id,NULL,'/customer/orders','normal',event_key); END IF;
   IF provider IS NOT NULL AND provider IS DISTINCT FROM customer THEN PERFORM public.at_create_notification(provider,'orders',event_name,title_text,message_text,'order',NEW.id,NULL,'/supplier/orders','normal',event_key); END IF;
 ELSIF recipient IS NOT NULL THEN
   PERFORM public.at_create_notification(recipient,'orders',event_name,title_text,message_text,'quotation',NEW.id,NULL,link,'normal',event_key);
 END IF;
 RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.at_marketplace_notice() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS at_marketplace_quotation_notice ON public.marketplace_quotations;
CREATE TRIGGER at_marketplace_quotation_notice AFTER INSERT OR UPDATE OF status ON public.marketplace_quotations FOR EACH ROW EXECUTE FUNCTION public.at_marketplace_notice();
DROP TRIGGER IF EXISTS at_marketplace_order_notice ON public.marketplace_orders;
CREATE TRIGGER at_marketplace_order_notice AFTER INSERT OR UPDATE OF status,payment_status ON public.marketplace_orders FOR EACH ROW EXECUTE FUNCTION public.at_marketplace_notice();
CREATE OR REPLACE FUNCTION public.at_commercial_summary() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT jsonb_build_object('commission_percent',s.commission_percent,'totals',COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM (SELECT currency,count(*) AS order_count,coalesce(sum(total_amount),0) AS order_value,round(coalesce(sum(total_amount),0)*s.commission_percent/100,2) AS estimated_commission FROM public.marketplace_orders WHERE status NOT IN ('cancelled','canceled','rejected') GROUP BY currency) t),'[]'::jsonb)) FROM public.at_commercial_settings s WHERE id=1;
$$;
REVOKE EXECUTE ON FUNCTION public.at_commercial_summary() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.at_commercial_summary() TO service_role;
COMMIT;

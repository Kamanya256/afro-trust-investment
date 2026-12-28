BEGIN;
CREATE OR REPLACE FUNCTION public.at_sync_central_notification_read()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF NEW.read_at IS DISTINCT FROM OLD.read_at AND NEW.deduplication_key LIKE 'engagement:%' THEN
 UPDATE public.at_engagement_notifications SET read_at=NEW.read_at
 WHERE user_id=NEW.user_id AND 'engagement:'||id::text=NEW.deduplication_key
 AND read_at IS DISTINCT FROM NEW.read_at;
 END IF;
 RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS trg_at_sync_central_notification_read ON public.at_notifications;
CREATE TRIGGER trg_at_sync_central_notification_read AFTER UPDATE OF read_at ON public.at_notifications FOR EACH ROW EXECUTE FUNCTION public.at_sync_central_notification_read();
REVOKE EXECUTE ON FUNCTION public.at_sync_central_notification_read() FROM PUBLIC,anon,authenticated;
COMMIT;

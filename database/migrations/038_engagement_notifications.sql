BEGIN;
CREATE TABLE IF NOT EXISTS public.at_engagement_notifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 appointment_id uuid NOT NULL REFERENCES public.at_business_appointments(id) ON DELETE CASCADE,
 message text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 read_at timestamptz
);
ALTER TABLE public.at_engagement_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.at_engagement_notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.at_engagement_notifications TO service_role;
CREATE INDEX IF NOT EXISTS at_engagement_notifications_user_created_idx ON public.at_engagement_notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS at_engagement_notifications_unread_idx ON public.at_engagement_notifications(user_id, created_at DESC) WHERE read_at IS NULL;
CREATE INDEX IF NOT EXISTS at_engagement_notifications_appointment_idx ON public.at_engagement_notifications(appointment_id);
CREATE OR REPLACE FUNCTION public.at_notify_appointment_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE recipient uuid; notice text;
BEGIN
 IF TG_OP = 'INSERT' THEN
  recipient := NEW.owner_id;
  notice := 'You have received a new appointment request.';
 ELSIF NEW.starts_at IS DISTINCT FROM OLD.starts_at THEN
  recipient := NEW.owner_id;
  notice := 'An appointment has been rescheduled and requires confirmation.';
 ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
  IF NEW.status = 'cancelled' THEN
   recipient := NEW.owner_id;
   notice := 'An appointment has been cancelled.';
  ELSIF NEW.status IN ('accepted', 'declined') THEN
   recipient := NEW.requester_id;
   notice := 'Your appointment has been ' || NEW.status || '.';
  END IF;
 END IF;
 IF recipient IS NOT NULL THEN
  INSERT INTO public.at_engagement_notifications(user_id, appointment_id, message)
  VALUES (recipient, NEW.id, notice);
 END IF;
 RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_at_notify_appointment_change ON public.at_business_appointments;
CREATE TRIGGER trg_at_notify_appointment_change AFTER INSERT OR UPDATE ON public.at_business_appointments FOR EACH ROW EXECUTE FUNCTION public.at_notify_appointment_change();
REVOKE EXECUTE ON FUNCTION public.at_notify_appointment_change() FROM PUBLIC, anon, authenticated;
COMMIT;

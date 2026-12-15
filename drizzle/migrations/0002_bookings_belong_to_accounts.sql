ALTER TABLE public.bookings ALTER COLUMN device_id SET DEFAULT gen_random_uuid();
COMMENT ON COLUMN public.bookings.device_id IS 'DEPRECATED: replaced by user_id';
ALTER TABLE public.bookings ADD COLUMN user_id uuid;
CREATE INDEX bookings_user_idx ON public.bookings (user_id, booking_date, start_hour);

GRANT SELECT, INSERT ON public.bookings TO authenticated;
GRANT UPDATE (status, cancelled_at) ON public.bookings TO authenticated;

CREATE POLICY "Players view their own bookings" ON public.bookings
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Players create their own bookings" ON public.bookings
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) AND status = 'confirmed' AND cancelled_at IS NULL);
CREATE POLICY "Players cancel their own bookings" ON public.bookings
  FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.check_booking_allowed()
RETURNS trigger LANGUAGE plpgsql SET search_path = public
AS $$
BEGIN
  IF NEW.user_id IS NULL THEN
    RAISE EXCEPTION 'BOOKING_NEEDS_ACCOUNT';
  END IF;
  PERFORM pg_advisory_xact_lock(
    hashtextextended(NEW.court_id::text || NEW.booking_date::text || NEW.start_hour::text, 0));
  IF (NEW.booking_date + make_interval(hours => NEW.start_hour))
       <= (now() AT TIME ZONE 'Asia/Kolkata') THEN
    RAISE EXCEPTION 'SLOT_PAST';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.courts c WHERE c.id = NEW.court_id AND c.status = 'active') THEN
    RAISE EXCEPTION 'COURT_UNAVAILABLE';
  END IF;
  IF EXISTS (SELECT 1 FROM public.slot_blocks s
             WHERE s.court_id = NEW.court_id AND s.block_date = NEW.booking_date
               AND s.start_hour = NEW.start_hour) THEN
    RAISE EXCEPTION 'SLOT_BLOCKED';
  END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.keep_cancelled_bookings_cancelled()
RETURNS trigger LANGUAGE plpgsql SET search_path = public
AS $$
BEGIN
  IF OLD.status = 'cancelled' AND NEW.status <> 'cancelled' THEN
    RAISE EXCEPTION 'BOOKING_ALREADY_CANCELLED';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER bookings_keep_cancelled BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.keep_cancelled_bookings_cancelled();
CREATE TABLE public.courts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  sport text NOT NULL CHECK (sport IN ('badminton', 'table_tennis', 'tennis')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'maintenance')),
  sort_order integer NOT NULL DEFAULT 100,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX courts_name_key ON public.courts (lower(name));

CREATE TABLE public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  court_id uuid NOT NULL REFERENCES public.courts(id) ON DELETE CASCADE,
  booking_date date NOT NULL,
  start_hour integer NOT NULL CHECK (start_hour BETWEEN 6 AND 21),
  player_name text NOT NULL CHECK (char_length(player_name) BETWEEN 1 AND 80),
  phone text NOT NULL CHECK (char_length(phone) BETWEEN 3 AND 30),
  match_type text NOT NULL CHECK (match_type IN ('singles', 'doubles')),
  device_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz
);
-- One confirmed booking per court and slot: this is what prevents double-booking.
CREATE UNIQUE INDEX bookings_one_confirmed_per_slot
  ON public.bookings (court_id, booking_date, start_hour) WHERE status = 'confirmed';
CREATE INDEX bookings_device_idx ON public.bookings (device_id, booking_date, start_hour);
CREATE INDEX bookings_date_idx ON public.bookings (booking_date);

CREATE TABLE public.slot_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  court_id uuid NOT NULL REFERENCES public.courts(id) ON DELETE CASCADE,
  block_date date NOT NULL,
  start_hour integer NOT NULL CHECK (start_hour BETWEEN 6 AND 21),
  kind text NOT NULL CHECK (kind IN ('coaching', 'maintenance')),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 120),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (court_id, block_date, start_hour)
);
CREATE INDEX slot_blocks_date_idx ON public.slot_blocks (block_date);

GRANT SELECT ON public.courts, public.slot_blocks TO anon, authenticated;
GRANT ALL ON public.courts, public.slot_blocks, public.bookings TO service_role;

ALTER TABLE public.courts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slot_blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view courts" ON public.courts
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone can view blocked slots" ON public.slot_blocks
  FOR SELECT TO anon, authenticated USING (true);
-- bookings has no policies on purpose: player details are reached only by the server.

-- Which slots are taken on a date, without exposing who booked them.
CREATE FUNCTION public.get_booked_slots(p_date date)
RETURNS TABLE (court_id uuid, start_hour integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT b.court_id, b.start_hour
  FROM public.bookings b
  WHERE b.booking_date = p_date AND b.status = 'confirmed';
$$;
REVOKE EXECUTE ON FUNCTION public.get_booked_slots(date) FROM public;
GRANT EXECUTE ON FUNCTION public.get_booked_slots(date) TO anon, authenticated, service_role;

CREATE FUNCTION public.check_booking_allowed()
RETURNS trigger LANGUAGE plpgsql SET search_path = public
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(
    hashtextextended(NEW.court_id::text || NEW.booking_date::text || NEW.start_hour::text, 0));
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
CREATE TRIGGER bookings_check_allowed BEFORE INSERT ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.check_booking_allowed();

CREATE FUNCTION public.check_block_allowed()
RETURNS trigger LANGUAGE plpgsql SET search_path = public
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(
    hashtextextended(NEW.court_id::text || NEW.block_date::text || NEW.start_hour::text, 0));
  IF EXISTS (SELECT 1 FROM public.bookings b
             WHERE b.court_id = NEW.court_id AND b.booking_date = NEW.block_date
               AND b.start_hour = NEW.start_hour AND b.status = 'confirmed') THEN
    RAISE EXCEPTION 'SLOT_BOOKED';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER slot_blocks_check_allowed BEFORE INSERT ON public.slot_blocks
  FOR EACH ROW EXECUTE FUNCTION public.check_block_allowed();

INSERT INTO public.courts (name, sport, sort_order) VALUES
  ('Badminton Court 1', 'badminton', 10),
  ('Badminton Court 2', 'badminton', 20),
  ('TT Table 1', 'table_tennis', 30),
  ('TT Table 2', 'table_tennis', 40),
  ('Tennis Court', 'tennis', 50);
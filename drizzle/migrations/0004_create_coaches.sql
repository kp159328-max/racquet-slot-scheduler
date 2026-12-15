CREATE TABLE public.coaches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  sport text NOT NULL CHECK (sport IN ('badminton', 'table_tennis', 'tennis')),
  schedule text NOT NULL DEFAULT '' CHECK (char_length(schedule) <= 80),
  phone text NOT NULL DEFAULT '' CHECK (char_length(phone) <= 30),
  email text NOT NULL DEFAULT '' CHECK (char_length(email) <= 255),
  sort_order integer NOT NULL DEFAULT 100,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.coaches TO anon, authenticated;
GRANT ALL ON public.coaches TO service_role;
ALTER TABLE public.coaches ENABLE ROW LEVEL SECURITY;
-- Coach contact details are published on the website on purpose.
CREATE POLICY "Anyone can view coaches" ON public.coaches
  FOR SELECT TO anon, authenticated USING (true);

INSERT INTO public.coaches (name, sport, schedule, phone, email, sort_order) VALUES
  ('Coach Rajesh Sharma', 'badminton', 'Mon–Sat, 6 AM – 10 AM', '+91 98765 00001', 'badminton.coach@college.edu', 10),
  ('Coach Priya Verma', 'table_tennis', 'Mon–Sat, 4 PM – 8 PM', '+91 98765 00002', 'tt.coach@college.edu', 20),
  ('Coach Amit Patel', 'tennis', 'Tue–Sun, 6 AM – 9 AM', '+91 98765 00003', 'tennis.coach@college.edu', 30);
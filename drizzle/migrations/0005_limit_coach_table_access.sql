DROP POLICY IF EXISTS "Anyone can view coaches" ON public.coaches;
REVOKE ALL ON public.coaches FROM anon, authenticated;
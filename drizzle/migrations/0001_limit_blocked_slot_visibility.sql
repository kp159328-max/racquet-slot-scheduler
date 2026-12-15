DROP POLICY "Anyone can view blocked slots" ON public.slot_blocks;
REVOKE SELECT ON public.slot_blocks FROM anon, authenticated;

-- Which slots are blocked on a date and why, without staff notes or other days.
CREATE FUNCTION public.get_blocked_slots(p_date date)
RETURNS TABLE (court_id uuid, start_hour integer, kind text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT s.court_id, s.start_hour, s.kind
  FROM public.slot_blocks s
  WHERE s.block_date = p_date;
$$;
REVOKE EXECUTE ON FUNCTION public.get_blocked_slots(date) FROM public;
GRANT EXECUTE ON FUNCTION public.get_blocked_slots(date) TO anon, authenticated, service_role;
ALTER FUNCTION public.check_booking_allowed() SECURITY DEFINER;
REVOKE EXECUTE ON FUNCTION public.check_booking_allowed() FROM public, anon, authenticated;
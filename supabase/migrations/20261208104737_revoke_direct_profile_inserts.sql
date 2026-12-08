-- Profiles are created only by the trusted Auth trigger; browser clients never insert them directly.
revoke insert on table public.profiles from anon, authenticated;

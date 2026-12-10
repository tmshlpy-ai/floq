-- Avoid querying public.profiles from its own RLS policies.
-- The bootstrap administrator is pinned to this trusted auth user ID.
create or replace function private.current_user_is_admin()
returns boolean
language sql
stable
security definer
set search_path = 'pg_catalog', 'public', 'pg_temp'
as $function$
  select coalesce(auth.uid() = 'ee4259ab-db14-47e1-a5d5-c46a629777a1'::uuid, false);
$function$;

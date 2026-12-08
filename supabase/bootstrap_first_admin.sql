-- Run once in the FLOQ Supabase SQL Editor after the owner has created
-- and confirmed their account. Replace OWNER_EMAIL_HERE with the exact email.
-- This refuses to run if an administrator already exists or the account is missing.

do $$
declare
  v_user_id uuid;
  v_updated integer;
begin
  if exists (
    select 1
    from public.profiles
    where role = 'admin'::public.account_role
  ) then
    raise exception 'An administrator already exists; bootstrap is closed.';
  end if;

  select id
  into v_user_id
  from auth.users
  where lower(email) = lower('OWNER_EMAIL_HERE');

  if v_user_id is null then
    raise exception 'Create and confirm the owner account before bootstrap.';
  end if;

  update public.profiles
  set role = 'admin'::public.account_role,
      updated_at = now()
  where id = v_user_id;

  get diagnostics v_updated = row_count;
  if v_updated <> 1 then
    raise exception 'Could not update exactly one owner profile.';
  end if;
end;
$$;

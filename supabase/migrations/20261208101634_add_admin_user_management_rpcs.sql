create or replace function public.admin_list_users()
returns table (
  user_id uuid,
  email text,
  display_name text,
  role public.account_role,
  grade_name text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not (select private.is_admin()) then
    raise exception 'Admin access required';
  end if;

  return query
  select p.id, u.email::text, p.display_name, p.role, g.name, p.created_at
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.grades g on g.id = p.grade_id
  order by p.created_at desc;
end;
$$;

revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

create or replace function public.admin_set_user_role(
  p_user_id uuid,
  p_role public.account_role
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing_role public.account_role;
begin
  if (select auth.uid()) is null or not (select private.is_admin()) then
    raise exception 'Admin access required';
  end if;

  if p_user_id = (select auth.uid()) then
    raise exception 'Administrators cannot change their own role';
  end if;

  if p_role not in ('student'::public.account_role, 'teacher'::public.account_role) then
    raise exception 'Only student and teacher roles can be assigned here';
  end if;

  select role into v_existing_role
  from public.profiles
  where id = p_user_id
  for update;

  if not found then
    raise exception 'User profile not found';
  end if;

  if v_existing_role = 'admin'::public.account_role then
    raise exception 'Administrator accounts require trusted manual changes';
  end if;

  update public.profiles
  set role = p_role,
      updated_at = now()
  where id = p_user_id;

  insert into public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
  values (
    (select auth.uid()),
    'user_role_updated',
    'profile',
    p_user_id,
    jsonb_build_object('new_role', p_role::text)
  );
end;
$$;

revoke all on function public.admin_set_user_role(uuid, public.account_role) from public, anon;
grant execute on function public.admin_set_user_role(uuid, public.account_role) to authenticated;

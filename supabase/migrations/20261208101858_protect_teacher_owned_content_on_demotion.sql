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

  if v_existing_role = 'teacher'::public.account_role
     and p_role = 'student'::public.account_role
     and (
       exists (select 1 from public.classes where teacher_id = p_user_id)
       or exists (select 1 from public.exams where teacher_id = p_user_id)
       or exists (select 1 from public.question_banks where teacher_id = p_user_id)
     ) then
    raise exception 'This teacher owns classes, exams, or question banks. Transfer or archive that content before demotion.';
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

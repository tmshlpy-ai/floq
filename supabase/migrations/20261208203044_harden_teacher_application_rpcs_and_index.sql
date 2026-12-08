create index if not exists teacher_applications_reviewed_by_idx
  on public.teacher_applications (reviewed_by)
  where reviewed_by is not null;

create or replace function private.submit_teacher_application(p_note text default '')
returns text language plpgsql security definer set search_path = ''
as $$
declare v_role public.account_role; v_status text;
begin
  if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
  select role into v_role from public.profiles where id = (select auth.uid()) for update;
  if not found then raise exception 'Profile not found'; end if;
  if v_role = 'teacher'::public.account_role then return 'approved'; end if;
  if v_role <> 'student'::public.account_role then raise exception 'Only student accounts can apply'; end if;
  insert into public.teacher_applications(user_id,status,note,created_at,reviewed_at,reviewed_by)
  values ((select auth.uid()),'pending',left(coalesce(p_note,''),1000),now(),null,null)
  on conflict (user_id) do update
    set status='pending',note=excluded.note,created_at=now(),reviewed_at=null,reviewed_by=null
    where public.teacher_applications.status='rejected';
  select status into v_status from public.teacher_applications where user_id=(select auth.uid());
  return v_status;
end;
$$;

create or replace function private.admin_list_teacher_applications()
returns table (application_id uuid,user_id uuid,email text,display_name text,note text,created_at timestamptz,status text)
language plpgsql security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not (select private.is_admin()) then
    raise exception 'Admin access required';
  end if;
  return query
    select a.id,a.user_id,u.email::text,p.display_name,a.note,a.created_at,a.status
    from public.teacher_applications a
    join auth.users u on u.id=a.user_id
    join public.profiles p on p.id=a.user_id
    where a.status='pending' order by a.created_at asc;
end;
$$;

create or replace function private.admin_review_teacher_application(p_application_id uuid,p_approve boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_user_id uuid; v_status text;
begin
  if (select auth.uid()) is null or not (select private.is_admin()) then
    raise exception 'Admin access required';
  end if;
  select user_id,status into v_user_id,v_status
  from public.teacher_applications where id=p_application_id for update;
  if not found then raise exception 'Application not found'; end if;
  if v_status <> 'pending' then raise exception 'Application already reviewed'; end if;
  if p_approve then perform public.admin_set_user_role(v_user_id,'teacher'::public.account_role); end if;
  update public.teacher_applications
    set status=case when p_approve then 'approved' else 'rejected' end,
        reviewed_at=now(),reviewed_by=(select auth.uid())
    where id=p_application_id;
  insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata)
  values ((select auth.uid()),
    case when p_approve then 'teacher_application_approved' else 'teacher_application_rejected' end,
    'teacher_application',p_application_id,
    jsonb_build_object('user_id',v_user_id,'approved',p_approve));
end;
$$;

create or replace function private.my_teacher_application_status()
returns text language sql security definer set search_path = ''
as $$
  select coalesce((select status from public.teacher_applications where user_id=(select auth.uid())),'none');
$$;

revoke all on function private.submit_teacher_application(text) from public, anon;
revoke all on function private.admin_list_teacher_applications() from public, anon;
revoke all on function private.admin_review_teacher_application(uuid,boolean) from public, anon;
revoke all on function private.my_teacher_application_status() from public, anon;
grant execute on function private.submit_teacher_application(text) to authenticated;
grant execute on function private.admin_list_teacher_applications() to authenticated;
grant execute on function private.admin_review_teacher_application(uuid,boolean) to authenticated;
grant execute on function private.my_teacher_application_status() to authenticated;

create or replace function public.submit_teacher_application(p_note text default '')
returns text language sql security invoker set search_path = ''
as $$ select private.submit_teacher_application(p_note); $$;
create or replace function public.admin_list_teacher_applications()
returns table (application_id uuid,user_id uuid,email text,display_name text,note text,created_at timestamptz,status text)
language sql security invoker set search_path = ''
as $$ select * from private.admin_list_teacher_applications(); $$;
create or replace function public.admin_review_teacher_application(p_application_id uuid,p_approve boolean)
returns void language sql security invoker set search_path = ''
as $$ select private.admin_review_teacher_application(p_application_id,p_approve); $$;
create or replace function public.my_teacher_application_status()
returns text language sql security invoker set search_path = ''
as $$ select private.my_teacher_application_status(); $$;

revoke all on function public.submit_teacher_application(text) from public, anon;
revoke all on function public.admin_list_teacher_applications() from public, anon;
revoke all on function public.admin_review_teacher_application(uuid,boolean) from public, anon;
revoke all on function public.my_teacher_application_status() from public, anon;
grant execute on function public.submit_teacher_application(text) to authenticated;
grant execute on function public.admin_list_teacher_applications() to authenticated;
grant execute on function public.admin_review_teacher_application(uuid,boolean) to authenticated;
grant execute on function public.my_teacher_application_status() to authenticated;

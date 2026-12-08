create or replace function private.admin_system_overview_impl()
returns table(total_users bigint,students bigint,teachers bigint,parents bigint,total_classes bigint,total_exams bigint,published_exams bigint,total_attempts bigint,graded_attempts bigint,total_lessons bigint,published_lessons bigint,total_assignments bigint,total_submissions bigint,total_certificates bigint,active_students_7d bigint,activity_events_7d bigint)
language plpgsql security definer set search_path='' as $$
begin
 if (select auth.uid()) is null or (select private.current_role())<>'admin'::public.account_role then raise exception 'Admin access required';end if;
 return query select
  (select count(*) from public.profiles)::bigint,
  (select count(*) from public.profiles where role='student'::public.account_role)::bigint,
  (select count(*) from public.profiles where role='teacher'::public.account_role)::bigint,
  (select count(*) from public.profiles where role='parent'::public.account_role)::bigint,
  (select count(*) from public.classes)::bigint,
  (select count(*) from public.exams)::bigint,
  (select count(*) from public.exams where status='published')::bigint,
  (select count(*) from public.attempts)::bigint,
  (select count(*) from public.attempts where status='graded')::bigint,
  (select count(*) from public.learning_resources)::bigint,
  (select count(*) from public.learning_resources where is_published)::bigint,
  (select count(*) from public.assignments)::bigint,
  (select count(*) from public.assignment_submissions)::bigint,
  (select count(*) from public.certificates)::bigint,
  (select count(distinct student_id) from (
    select student_id from public.student_activity_events where created_at>=now()-interval '7 days'
    union select student_id from public.attempts where started_at>=now()-interval '7 days'
   ) active)::bigint,
  (select count(*) from public.student_activity_events where created_at>=now()-interval '7 days')::bigint;
end;$$;
create or replace function public.admin_system_overview()
returns table(total_users bigint,students bigint,teachers bigint,parents bigint,total_classes bigint,total_exams bigint,published_exams bigint,total_attempts bigint,graded_attempts bigint,total_lessons bigint,published_lessons bigint,total_assignments bigint,total_submissions bigint,total_certificates bigint,active_students_7d bigint,activity_events_7d bigint)
language sql security invoker set search_path='' as $$ select * from private.admin_system_overview_impl(); $$;
revoke all on function private.admin_system_overview_impl() from public,anon;
grant execute on function private.admin_system_overview_impl() to authenticated;
revoke all on function public.admin_system_overview() from public,anon;
grant execute on function public.admin_system_overview() to authenticated;
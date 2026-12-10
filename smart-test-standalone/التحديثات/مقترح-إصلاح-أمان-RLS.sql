-- SMART TEST production security remediation proposal.
-- IMPORTANT: REVIEW ONLY. DO NOT RUN until a complete, restorable backup exists
-- and the owner has reviewed the exact effects. This file has NOT been applied.
begin;

-- 1) The existing broad teacher policy overrides the intended scoped policy
-- because PostgreSQL combines permissive policies with OR.
-- Keep profiles_teacher_select_students_with_attempts and make its helper
-- describe students in grades for which this teacher owns an exam.
create or replace function private.teacher_can_view_student(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'pg_catalog', 'public', 'private', 'auth', 'pg_temp'
as $function$
  select auth.uid() is not null
     and private.current_user_is_teacher()
     and exists (
       select 1
       from public.profiles student
       join public.exams e on e.grade = student.grade
       where student.id = p_student_id
         and student.role = 'student'
         and e.created_by = auth.uid()
     );
$function$;

drop policy if exists profiles_teacher_select_all_students on public.profiles;

-- 2) Teachers should only see login events for students in grades they teach.
drop policy if exists profile_login_events_teacher_read on public.profile_login_events;
create policy profile_login_events_teacher_read_own_students
on public.profile_login_events
for select
to authenticated
using (
  private.current_user_is_teacher()
  and event_type = 'login'
  and private.teacher_can_view_student(user_id)
);

-- 3) Grade aggregates must follow the same teacher scope.
create or replace function public.get_teacher_student_grade_counts()
returns table(grade integer, student_count bigint)
language sql
stable
security definer
set search_path to 'pg_catalog', 'public', 'private', 'auth', 'pg_temp'
as $function$
  select p.grade::integer, count(*)::bigint
  from public.profiles p
  where p.role = 'student'
    and (
      private.current_user_is_admin()
      or private.teacher_can_view_student(p.id)
    )
  group by p.grade
  order by p.grade nulls last;
$function$;

-- 4) Prevent deletion of a student account from cascading into exam attempts
-- and attempt answers. Use account deactivation/archival for historical users.
create or replace function public.admin_delete_student(p_student_id uuid)
returns void
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'auth', 'private', 'pg_temp'
as $function$
begin
  if auth.uid() is null or not private.current_user_is_admin() then
    raise exception 'غير مصرح لك بحذف الطلاب';
  end if;
  if p_student_id is null or p_student_id = auth.uid() then
    raise exception 'لا يمكن حذف هذا الحساب';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = p_student_id and role = 'student'
  ) then
    raise exception 'الطالب غير موجود';
  end if;
  if exists (
    select 1 from public.exam_attempts
    where student_id = p_student_id
  ) then
    raise exception 'لا يمكن حذف هذا الحساب لأنه يمتلك محاولات امتحان محفوظة؛ حفاظًا على النتائج استخدم تعطيل الحساب بدل الحذف';
  end if;
  if exists (
    select 1 from public.exams
    where created_by = p_student_id
  ) then
    raise exception 'لا يمكن حذف هذا الحساب لأنه أنشأ اختبارات؛ حفاظًا على الاختبارات وبياناتها';
  end if;
  delete from auth.users where id = p_student_id;
  if not found then
    raise exception 'تعذر حذف حساب الطالب';
  end if;
end;
$function$;

commit;

-- Not included in this patch:
-- - admin_delete_attempt still deletes an attempt and its answers by cascade.
--   Remove its UI affordance or add a reasoned audit/soft-delete workflow.
-- - The questions_question_type_check constraint currently permits only
--   multiple_choice and matching, despite RPC code paths for other types.
-- - exams_grade_range currently caps grades at 7; grade 7 is legacy college
--   (first-year Sports Science), so extend grade codes without reassigning it.
-- - Offline answers require a new idempotent autosave RPC and a bounded,
--   server-enforced offline submission grace period.

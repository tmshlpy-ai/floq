-- Align exam visibility and attempt creation with the student's grade, stage,
-- university, academic year, and actual class membership.
create or replace function private.can_start_exam(p_exam_id uuid, p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select p_student_id = (select auth.uid())
    and exists (
      select 1
      from public.profiles p
      join public.exams e on e.id = p_exam_id
      left join public.grades g on g.id = p.grade_id
      where p.id = p_student_id
        and p.role = 'student'::public.account_role
        and e.status = 'published'::public.exam_status
        and e.published_at is not null
        and (e.starts_at is null or e.starts_at <= now())
        and (e.ends_at is null or e.ends_at > now())
        and (e.grade_id is null or e.grade_id = p.grade_id)
        and (e.target_stage_id is null or e.target_stage_id = g.stage_id)
        and (e.university_id is null or e.university_id = p.university_id)
        and (e.academic_year is null or e.academic_year = p.academic_year)
        and (e.class_id is null or (select private.is_class_member(e.class_id, p_student_id)))
    );
$function$;

drop policy if exists "published exams readable by assigned students" on public.exams;
create policy "published exams readable by assigned students"
  on public.exams
  for select
  to authenticated
  using (
    (
      teacher_id = (select auth.uid())
      and (select private.is_teacher_or_admin())
    )
    or (
      (select private.current_role()) = 'teacher'::public.account_role
      and university_id is not null
      and university_id = (
        select p.university_id from public.profiles p
        where p.id = (select auth.uid())
      )
    )
    or (
      status = 'published'::public.exam_status
      and published_at is not null
      and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at > now())
      and (grade_id is null or grade_id = (select private.current_user_grade((select auth.uid()))))
      and (
        target_stage_id is null
        or target_stage_id = (
          select g.stage_id
          from public.profiles p
          join public.grades g on g.id = p.grade_id
          where p.id = (select auth.uid())
        )
      )
      and (
        university_id is null
        or university_id = (
          select p.university_id from public.profiles p
          where p.id = (select auth.uid())
        )
      )
      and (
        academic_year is null
        or academic_year = (
          select p.academic_year from public.profiles p
          where p.id = (select auth.uid())
        )
      )
      and (
        class_id is null
        or (select private.is_class_member(class_id, (select auth.uid())))
      )
      and (select private.current_role()) = 'student'::public.account_role
    )
    or (select private.has_active_attempt(exams.id, (select auth.uid())))
    or (select private.is_admin())
  );

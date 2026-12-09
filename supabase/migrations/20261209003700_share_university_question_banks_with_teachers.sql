drop policy if exists "teachers manage own question banks" on public.question_banks;
create policy "teachers read own and university question banks"
on public.question_banks for select to authenticated
using (
  (select private.is_admin())
  or teacher_id=(select auth.uid())
  or (
    (select private.current_role())='teacher'::public.account_role
    and university_id is not null
    and university_id=(select p.university_id from public.profiles p where p.id=(select auth.uid()))
  )
);
create policy "teachers insert own question banks"
on public.question_banks for insert to authenticated
with check (
  (select private.is_admin())
  or (
    teacher_id=(select auth.uid())
    and (select private.current_role())='teacher'::public.account_role
    and university_id is not distinct from (select p.university_id from public.profiles p where p.id=(select auth.uid()))
  )
);
create policy "teachers update own question banks"
on public.question_banks for update to authenticated
using (
  (select private.is_admin())
  or (teacher_id=(select auth.uid()) and (select private.current_role())='teacher'::public.account_role)
)
with check (
  (select private.is_admin())
  or (
    teacher_id=(select auth.uid())
    and (select private.current_role())='teacher'::public.account_role
    and university_id is not distinct from (select p.university_id from public.profiles p where p.id=(select auth.uid()))
  )
);
create policy "teachers delete own question banks"
on public.question_banks for delete to authenticated
using (
  (select private.is_admin())
  or (teacher_id=(select auth.uid()) and (select private.current_role())='teacher'::public.account_role)
);

drop policy if exists "questions visible to bank owner or assigned students" on public.questions;
create policy "questions visible to bank owner or assigned students"
on public.questions for select to authenticated
using (
  exists(
    select 1 from public.question_banks qb
    where qb.id=questions.bank_id and (
      qb.teacher_id=(select auth.uid())
      or (select private.is_admin())
      or (
        (select private.current_role())='teacher'::public.account_role
        and qb.university_id is not null
        and qb.university_id=(select p.university_id from public.profiles p where p.id=(select auth.uid()))
      )
    )
  )
  or exists(
    select 1 from public.exam_questions eq
    join public.exams e on e.id=eq.exam_id
    join public.profiles p on p.id=(select auth.uid())
    left join public.grades g on g.id=p.grade_id
    where eq.question_id=questions.id
      and e.status='published'::public.exam_status
      and e.published_at is not null
      and (e.starts_at is null or e.starts_at<=now())
      and (e.ends_at is null or e.ends_at>now())
      and (e.grade_id is null or e.grade_id=p.grade_id)
      and (e.target_stage_id is null or e.target_stage_id=g.stage_id)
      and (e.university_id is null or e.university_id=p.university_id)
      and (e.academic_year is null or e.academic_year=p.academic_year)
      and (e.class_id is null or exists(select 1 from public.class_members cm where cm.class_id=e.class_id and cm.student_id=p.id))
      and (select private.current_role())='student'::public.account_role
  )
  or exists(
    select 1 from public.exam_questions eq
    join public.exams e on e.id=eq.exam_id
    join public.attempts a on a.exam_id=e.id
    where eq.question_id=questions.id
      and a.student_id=(select auth.uid())
      and a.status='in_progress'::public.attempt_status
      and a.submitted_at is null
      and (e.duration_minutes is null or now() < a.started_at + make_interval(mins=>e.duration_minutes))
  )
  or (select private.is_admin())
);

drop policy if exists "published exams readable by assigned students" on public.exams;
create policy "published exams readable by assigned students"
on public.exams for select to authenticated
using (
  (teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin()))
  or (
    (select private.current_role())='teacher'::public.account_role
    and university_id is not null
    and university_id=(select p.university_id from public.profiles p where p.id=(select auth.uid()))
  )
  or (
    status='published'::public.exam_status
    and published_at is not null
    and (starts_at is null or starts_at<=now())
    and (ends_at is null or ends_at>now())
    and (grade_id is null or grade_id=(select private.current_user_grade((select auth.uid()))))
    and (target_stage_id is null or target_stage_id=(
      select g.stage_id from public.profiles p join public.grades g on g.id=p.grade_id where p.id=(select auth.uid())
    ))
    and (university_id is null or university_id=(select p.university_id from public.profiles p where p.id=(select auth.uid())))
    and (academic_year is null or academic_year=(select p.academic_year from public.profiles p where p.id=(select auth.uid())))
    and (select private.current_role())='student'::public.account_role
  )
  or (select private.has_active_attempt(exams.id,(select auth.uid())))
  or (select private.is_admin())
);

create or replace function private.can_read_attempt(p_exam_id uuid, p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select p_student_id=(select auth.uid())
    or exists (
      select 1 from public.exams e
      join public.profiles teacher_profile on teacher_profile.id=(select auth.uid())
      where e.id=p_exam_id
        and (
          e.teacher_id=(select auth.uid())
          or (
            teacher_profile.role='teacher'::public.account_role
            and e.university_id is not null
            and e.university_id=teacher_profile.university_id
          )
        )
    )
    or (select private.is_admin());
$function$;

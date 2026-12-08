drop policy if exists "published exams readable by assigned students" on public.exams;
create policy "published exams readable by assigned students" on public.exams
for select to authenticated
using (
 ((teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin()))
 or (
  status='published'::public.exam_status and published_at is not null
  and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>now())
  and (grade_id is null or grade_id=(select private.current_user_grade((select auth.uid()))))
  and (select private.current_role())='student'::public.account_role
 )
 or (select private.has_active_attempt(exams.id,(select auth.uid())))
 or (select private.is_admin())
);

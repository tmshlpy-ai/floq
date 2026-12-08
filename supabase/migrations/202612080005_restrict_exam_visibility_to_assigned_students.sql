-- Prevent students from seeing class-scoped exams unless they joined the class.
drop policy if exists "published exams readable by students" on public.exams;
create policy "published exams readable by assigned students" on public.exams for select to authenticated
using(
 (teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin()))
 or (
  status='published' and published_at is not null
  and (starts_at is null or starts_at<=now())
  and (ends_at is null or ends_at>now())
  and (grade_id is null or grade_id=(select p.grade_id from public.profiles p where p.id=(select auth.uid())))
  and (class_id is null or exists(select 1 from public.class_members cm where cm.class_id=exams.class_id and cm.student_id=(select auth.uid())))
  and (select private.current_role())='student'::public.account_role
 )
 or (select private.is_admin())
);

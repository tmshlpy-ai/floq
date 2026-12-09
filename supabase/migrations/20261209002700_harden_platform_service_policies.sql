-- Correct anonymous access and restrict practical assessment writes to the teacher's enrolled students.
drop policy if exists "teacher profiles visible when approved or self" on public.teacher_profiles;
create policy "approved teacher profiles public" on public.teacher_profiles for select to anon using(approved);
create policy "approved teacher profiles and owner or admin" on public.teacher_profiles for select to authenticated using(approved or user_id=(select auth.uid()) or (select private.is_admin()));
drop policy if exists "teachers create assessments for their rubric" on public.practical_assessments;
create policy "teachers assess their enrolled students" on public.practical_assessments for insert to authenticated
with check(teacher_id=(select auth.uid())
 and exists(select 1 from public.practical_rubrics r where r.id=rubric_id and r.teacher_id=(select auth.uid()))
 and exists(select 1 from public.classes c join public.class_members cm on cm.class_id=c.id where c.teacher_id=(select auth.uid()) and cm.student_id=practical_assessments.student_id));
grant insert,update,delete on public.universities_directory to authenticated;

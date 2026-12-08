-- Allow teachers to read only profile rows for students in their own classes or exams.
create policy "teachers read profiles of their students" on public.profiles for select to authenticated
using(
 (select private.is_admin())
 or exists(select 1 from public.class_members cm join public.classes c on c.id=cm.class_id where cm.student_id=profiles.id and c.teacher_id=(select auth.uid()))
 or exists(select 1 from public.attempts a join public.exams e on e.id=a.exam_id where a.student_id=profiles.id and e.teacher_id=(select auth.uid()))
);

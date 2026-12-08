drop policy if exists "profile owner reads own" on public.profiles;
drop policy if exists "teachers read profiles of their students" on public.profiles;

create policy "profiles readable by owner assigned teachers and admins"
on public.profiles
for select
to authenticated
using (
  id = (select auth.uid())
  or (select private.is_admin())
  or exists (
    select 1
    from public.class_members cm
    join public.classes c on c.id = cm.class_id
    where cm.student_id = profiles.id
      and c.teacher_id = (select auth.uid())
  )
  or exists (
    select 1
    from public.attempts a
    join public.exams e on e.id = a.exam_id
    where a.student_id = profiles.id
      and e.teacher_id = (select auth.uid())
  )
);

-- A teacher may assign an exam only to a class they own.
drop policy if exists "teachers create own exams" on public.exams;
create policy "teachers create own exams"
  on public.exams
  for insert
  to authenticated
  with check (
    teacher_id = (select auth.uid())
    and (select private.is_teacher_or_admin())
    and not (university_id is distinct from (
      select p.university_id from public.profiles p where p.id = (select auth.uid())
    ))
    and (
      class_id is null
      or (select private.owns_class(class_id, (select auth.uid())))
    )
  );

drop policy if exists "teachers update own exams" on public.exams;
create policy "teachers update own exams"
  on public.exams
  for update
  to authenticated
  using (
    teacher_id = (select auth.uid())
    and (select private.is_teacher_or_admin())
  )
  with check (
    teacher_id = (select auth.uid())
    and (select private.is_teacher_or_admin())
    and not (university_id is distinct from (
      select p.university_id from public.profiles p where p.id = (select auth.uid())
    ))
    and (
      class_id is null
      or (select private.owns_class(class_id, (select auth.uid())))
    )
  );

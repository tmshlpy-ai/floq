drop policy if exists "users read active and admins read all institution courses" on public.institution_courses;
create policy "public reads active and admins read all institution courses"
on public.institution_courses for select to anon, authenticated
using (active = true or (select private.is_admin()));

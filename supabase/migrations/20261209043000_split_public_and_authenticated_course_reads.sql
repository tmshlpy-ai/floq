drop policy if exists "public reads active institution courses" on public.institution_courses;
drop policy if exists "public reads active and admins read all institution courses" on public.institution_courses;
drop policy if exists "users read active and admins read all institution courses" on public.institution_courses;
create policy "public reads active institution courses"
on public.institution_courses for select to anon
using (active = true);
create policy "users read active and admins read all institution courses"
on public.institution_courses for select to authenticated
using (active = true or (select private.is_admin()));

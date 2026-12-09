drop policy if exists "active institution courses readable" on public.institution_courses;
drop policy if exists "admins manage institution courses" on public.institution_courses;
drop policy if exists "admins insert institution courses" on public.institution_courses;
drop policy if exists "admins update institution courses" on public.institution_courses;
drop policy if exists "admins delete institution courses" on public.institution_courses;

create policy "public reads active institution courses"
on public.institution_courses for select to anon
using (active = true);

create policy "users read active and admins read all institution courses"
on public.institution_courses for select to authenticated
using (active = true or (select private.is_admin()));

create policy "admins insert institution courses"
on public.institution_courses for insert to authenticated
with check ((select private.is_admin()));

create policy "admins update institution courses"
on public.institution_courses for update to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));

create policy "admins delete institution courses"
on public.institution_courses for delete to authenticated
using ((select private.is_admin()));

drop policy if exists "public verified schools readable" on public.school_directory;
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid='public.school_directory'::regclass
      and conname='school_directory_verified_requires_source'
  ) then
    alter table public.school_directory
      add constraint school_directory_verified_requires_source
      check (not verified or (source_url is not null and source_url ~* '^https://'));
  end if;
end $$;

drop policy if exists "public reads active institution courses" on public.institution_courses;
drop policy if exists "users read active and admins read all institution courses" on public.institution_courses;
drop policy if exists "public reads active and admins read all institution courses" on public.institution_courses;
create policy "public reads active institution courses"
on public.institution_courses for select to anon
using (active = true);
create policy "users read active and admins read all institution courses"
on public.institution_courses for select to authenticated
using (active = true or (select private.is_admin()));

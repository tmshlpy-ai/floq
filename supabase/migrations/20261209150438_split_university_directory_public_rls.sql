-- Keep public university reads independent from private admin authorization helpers.
-- Anonymous visitors must be able to read active directory rows without invoking private.is_admin().
drop policy if exists "active universities and admin review readable" on public.universities_directory;
drop policy if exists "public reads active universities" on public.universities_directory;
drop policy if exists "authenticated reads active universities and admin review" on public.universities_directory;

create policy "public reads active universities"
  on public.universities_directory
  for select
  to anon
  using (active = true);

create policy "authenticated reads active universities and admin review"
  on public.universities_directory
  for select
  to authenticated
  using (active = true or (select private.is_admin()));

drop policy if exists "public reads verified active schools" on public.school_directory;
create policy "public reads verified active schools"
on public.school_directory for select to anon
using (active = true and verified = true);

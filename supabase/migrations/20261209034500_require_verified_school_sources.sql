drop policy if exists "public verified schools readable" on public.school_directory;
alter table public.school_directory
  add constraint school_directory_verified_requires_source
  check (not verified or (source_url is not null and source_url ~* '^https://'));

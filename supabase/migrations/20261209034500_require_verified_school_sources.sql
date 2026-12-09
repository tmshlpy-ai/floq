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

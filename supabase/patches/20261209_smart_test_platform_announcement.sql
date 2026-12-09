-- SMART TEST compatibility patch: public announcements with role-checked admin writes.
-- The live SMART TEST database uses private.current_user_is_admin(), not the
-- FLOQ-specific current_role()/audit_logs objects in the older shared migration.

create table if not exists public.platform_announcements (
  id smallint primary key default 1 check (id = 1),
  enabled boolean not null default false,
  message text not null default '' check (char_length(message) <= 300),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.platform_announcements enable row level security;

revoke all on table public.platform_announcements from public;
grant select on table public.platform_announcements to anon, authenticated;
grant insert, update on table public.platform_announcements to authenticated;

drop policy if exists platform_announcements_public_read_enabled on public.platform_announcements;
create policy platform_announcements_public_read_enabled
  on public.platform_announcements for select to anon
  using (enabled = true);

drop policy if exists platform_announcements_authenticated_read_enabled_or_admin on public.platform_announcements;
create policy platform_announcements_authenticated_read_enabled_or_admin
  on public.platform_announcements for select to authenticated
  using (enabled = true or (select private.current_user_is_admin()));

drop policy if exists platform_announcements_admin_insert on public.platform_announcements;
create policy platform_announcements_admin_insert
  on public.platform_announcements for insert to authenticated
  with check ((select private.current_user_is_admin()));

drop policy if exists platform_announcements_admin_update on public.platform_announcements;
create policy platform_announcements_admin_update
  on public.platform_announcements for update to authenticated
  using ((select private.current_user_is_admin()))
  with check ((select private.current_user_is_admin()));

create or replace function public.get_platform_announcement()
returns table(enabled boolean, message text)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.enabled, a.message
  from public.platform_announcements as a
  where a.id = 1;
$$;

create or replace function public.admin_get_platform_announcement()
returns table(enabled boolean, message text, updated_at timestamptz)
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if (select auth.uid()) is null
     or not (select private.current_user_is_admin()) then
    raise exception 'Admin access required';
  end if;

  return query
    select a.enabled, a.message, a.updated_at
    from public.platform_announcements as a
    where a.id = 1;
end;
$$;

create or replace function public.admin_update_platform_announcement(
  p_enabled boolean,
  p_message text
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_message text := trim(coalesce(p_message, ''));
begin
  if (select auth.uid()) is null
     or not (select private.current_user_is_admin()) then
    raise exception 'Admin access required';
  end if;

  if char_length(v_message) > 300 then
    raise exception 'Announcement must be 300 characters or fewer';
  end if;

  insert into public.platform_announcements
    (id, enabled, message, updated_by, updated_at)
  values
    (1, coalesce(p_enabled, false), v_message, (select auth.uid()), now())
  on conflict (id) do update
    set enabled = excluded.enabled,
        message = excluded.message,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at;

  return true;
end;
$$;

revoke all on function public.get_platform_announcement() from public;
grant execute on function public.get_platform_announcement() to anon, authenticated;

revoke all on function public.admin_get_platform_announcement() from public, anon;
grant execute on function public.admin_get_platform_announcement() to authenticated;

revoke all on function public.admin_update_platform_announcement(boolean, text) from public, anon;
grant execute on function public.admin_update_platform_announcement(boolean, text) to authenticated;

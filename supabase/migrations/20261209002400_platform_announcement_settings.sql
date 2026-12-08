create table if not exists private.platform_settings(
 setting_key text primary key,
 setting_value jsonb not null,
 updated_by uuid references public.profiles(id) on delete set null,
 updated_at timestamptz not null default now()
);
alter table private.platform_settings enable row level security;
create or replace function private.get_platform_announcement_impl()
returns table(enabled boolean,message text)
language sql security definer set search_path='' as $$
 select coalesce((select (setting_value#>>'{}')::boolean from private.platform_settings where setting_key='announcement_enabled'),false),
        coalesce((select setting_value#>>'{}' from private.platform_settings where setting_key='announcement_message'),'');
$$;
create or replace function public.get_platform_announcement()
returns table(enabled boolean,message text)
language sql security invoker set search_path='' as $$ select * from private.get_platform_announcement_impl(); $$;
create or replace function private.admin_get_platform_announcement_impl()
returns table(enabled boolean,message text,updated_at timestamptz)
language plpgsql security definer set search_path='' as $$
begin
 if (select auth.uid()) is null or (select private.current_role())<>'admin'::public.account_role then raise exception 'Admin access required';end if;
 return query select coalesce((select (setting_value#>>'{}')::boolean from private.platform_settings where setting_key='announcement_enabled'),false),
  coalesce((select setting_value#>>'{}' from private.platform_settings where setting_key='announcement_message'),''),
  (select max(updated_at) from private.platform_settings where setting_key in ('announcement_enabled','announcement_message'));
end;$$;
create or replace function public.admin_get_platform_announcement()
returns table(enabled boolean,message text,updated_at timestamptz)
language sql security invoker set search_path='' as $$ select * from private.admin_get_platform_announcement_impl(); $$;
create or replace function private.admin_update_platform_announcement_impl(p_enabled boolean,p_message text)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_message text:=trim(coalesce(p_message,''));
begin
 if (select auth.uid()) is null or (select private.current_role())<>'admin'::public.account_role then raise exception 'Admin access required';end if;
 if length(v_message)>300 then raise exception 'Announcement must be 300 characters or fewer';end if;
 insert into private.platform_settings(setting_key,setting_value,updated_by,updated_at) values
 ('announcement_enabled',to_jsonb(coalesce(p_enabled,false)),(select auth.uid()),now()),
 ('announcement_message',to_jsonb(v_message),(select auth.uid()),now())
 on conflict(setting_key) do update set setting_value=excluded.setting_value,updated_by=excluded.updated_by,updated_at=excluded.updated_at;
 insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata) values((select auth.uid()),'platform_announcement_updated','platform_setting',null,jsonb_build_object('enabled',coalesce(p_enabled,false),'message_length',length(v_message)));
 return true;
end;$$;
create or replace function public.admin_update_platform_announcement(p_enabled boolean,p_message text)
returns boolean language sql security invoker set search_path='' as $$ select private.admin_update_platform_announcement_impl(p_enabled,p_message); $$;
revoke all on function private.get_platform_announcement_impl() from public,anon;
grant execute on function private.get_platform_announcement_impl() to anon,authenticated;
revoke all on function private.admin_get_platform_announcement_impl() from public,anon;
grant execute on function private.admin_get_platform_announcement_impl() to authenticated;
revoke all on function private.admin_update_platform_announcement_impl(boolean,text) from public,anon;
grant execute on function private.admin_update_platform_announcement_impl(boolean,text) to authenticated;
revoke all on function public.get_platform_announcement() from public;
grant execute on function public.get_platform_announcement() to anon,authenticated;
revoke all on function public.admin_get_platform_announcement() from public,anon;
grant execute on function public.admin_get_platform_announcement() to authenticated;
revoke all on function public.admin_update_platform_announcement(boolean,text) from public,anon;
grant execute on function public.admin_update_platform_announcement(boolean,text) to authenticated;
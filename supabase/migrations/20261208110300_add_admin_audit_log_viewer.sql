create or replace function private.admin_list_audit_logs(p_limit integer default 50)
returns table (
  log_id bigint,
  actor_email text,
  action text,
  entity_type text,
  entity_id uuid,
  metadata jsonb,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not (select private.is_admin()) then
    raise exception 'Admin access required';
  end if;

  return query
  select
    l.id,
    coalesce(u.email::text, ''),
    l.action,
    l.entity_type,
    l.entity_id,
    l.metadata,
    l.created_at
  from public.audit_logs l
  left join auth.users u on u.id = l.actor_id
  order by l.created_at desc
  limit greatest(1, least(coalesce(p_limit, 50), 100));
end;
$$;

revoke all on function private.admin_list_audit_logs(integer) from public, anon;
grant execute on function private.admin_list_audit_logs(integer) to authenticated;

create or replace function public.admin_list_audit_logs(p_limit integer default 50)
returns table (
  log_id bigint,
  actor_email text,
  action text,
  entity_type text,
  entity_id uuid,
  metadata jsonb,
  created_at timestamptz
)
language sql
security invoker
set search_path = ''
as $$
  select * from private.admin_list_audit_logs(p_limit);
$$;

revoke all on function public.admin_list_audit_logs(integer) from public, anon;
grant execute on function public.admin_list_audit_logs(integer) to authenticated;

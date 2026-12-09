create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select coalesce(
    private.current_role() = 'admin'::public.account_role
    and exists (
      select 1
      from public.admin_device_bindings b
      where b.user_id = (select auth.uid())
        and b.device_token_hash = substring(
          coalesce(
            nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-client-info',
            ''
          )
          from 'floq-device-hash=([0-9a-f]{64})'
        )
    ),
    false
  );
$function$;

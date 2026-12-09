create table if not exists public.admin_device_bindings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  device_token_hash text not null check (length(device_token_hash) = 64),
  device_label text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

alter table public.admin_device_bindings enable row level security;
revoke all on table public.admin_device_bindings from public, anon, authenticated;

create or replace function private.verify_admin_device_impl(
  p_device_token text,
  p_device_label text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_existing_hash text;
  v_hash text;
begin
  if v_uid is null then
    raise exception 'يجب تسجيل الدخول أولاً';
  end if;

  select u.id into v_owner
  from auth.users u
  where lower(u.email) = 'tmshlpy@gmail.com'
  limit 1;

  if v_owner is null or v_uid <> v_owner then
    raise exception 'هذه لوحة الإدارة مخصصة لحساب مالك المنصة فقط';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = v_uid and p.role = 'admin'
  ) then
    raise exception 'صلاحية المدير غير مفعلة لهذا الحساب';
  end if;

  if p_device_token is null or length(p_device_token) < 32 or length(p_device_token) > 200 then
    raise exception 'تعذر التحقق من الجهاز الحالي';
  end if;

  v_hash := encode(pg_catalog.sha256(convert_to(p_device_token, 'UTF8')), 'hex');

  select b.device_token_hash into v_existing_hash
  from public.admin_device_bindings b
  where b.user_id = v_uid
  for update;

  if v_existing_hash is null then
    insert into public.admin_device_bindings(user_id, device_token_hash, device_label)
    values (v_uid, v_hash, left(coalesce(p_device_label, 'جهاز موثوق'), 180));
    return true;
  end if;

  if v_existing_hash <> v_hash then
    raise exception 'هذا الجهاز غير مسجل كجهاز الإدارة الموثوق';
  end if;

  update public.admin_device_bindings
  set last_seen_at = now(),
      device_label = left(coalesce(p_device_label, device_label), 180)
  where user_id = v_uid;

  return true;
end;
$function$;

revoke all on function private.verify_admin_device_impl(text, text) from public, anon;
grant execute on function private.verify_admin_device_impl(text, text) to authenticated;

create or replace function public.verify_admin_device(
  p_device_token text,
  p_device_label text default null
)
returns boolean
language sql
security invoker
set search_path = ''
as $function$
  select private.verify_admin_device_impl(p_device_token, p_device_label);
$function$;

revoke all on function public.verify_admin_device(text, text) from public, anon;
grant execute on function public.verify_admin_device(text, text) to authenticated;

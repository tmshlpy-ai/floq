create table public.platform_health_events(
 id uuid primary key default gen_random_uuid(),
 user_id uuid references public.profiles(id) on delete set null,
 event_type text not null check(event_type in ('client_render_error','manual_retry','network_error','sync_recovered')),
 route text not null default '' check(length(route)<=200),
 safe_code text not null default '' check(length(safe_code)<=80),
 created_at timestamptz not null default now()
);
create index platform_health_events_created_idx on public.platform_health_events(created_at desc);
alter table public.platform_health_events enable row level security;
revoke all on public.platform_health_events from public,anon;
grant insert on public.platform_health_events to authenticated;
grant select on public.platform_health_events to authenticated;
create policy "authenticated users log own safe health events" on public.platform_health_events for insert to authenticated with check(user_id=(select auth.uid()));
create policy "admins read health events" on public.platform_health_events for select to authenticated using((select private.is_admin()));

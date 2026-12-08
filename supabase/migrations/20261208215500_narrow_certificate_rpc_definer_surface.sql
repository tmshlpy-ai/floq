-- Use invoker wrappers for authenticated-only operations; keep private helpers unexposed.
grant usage on schema private to authenticated;
grant execute on function private.issue_certificate(uuid) to authenticated;
grant execute on function private.record_floq_auth_event(text) to authenticated;

create or replace function public.issue_certificate(p_attempt_id uuid)
returns public.certificates
language sql
security invoker
set search_path = ''
as $$ select private.issue_certificate(p_attempt_id); $$;
revoke all on function public.issue_certificate(uuid) from public, anon;
grant execute on function public.issue_certificate(uuid) to authenticated;

create or replace function public.record_floq_auth_event(p_action text)
returns void
language sql
security invoker
set search_path = ''
as $$ select private.record_floq_auth_event(p_action); $$;
revoke all on function public.record_floq_auth_event(text) from public, anon;
grant execute on function public.record_floq_auth_event(text) to authenticated;

-- Public certificate verification is intentionally SECURITY DEFINER: it returns
-- only the single certificate whose unguessable code matches the supplied value.
revoke all on function public.verify_certificate(text) from public, authenticated;
grant execute on function public.verify_certificate(text) to anon;

-- Keep private helpers unreachable to API roles; expose only narrowly scoped wrappers.
revoke usage on schema private from anon, authenticated;
revoke all on function private.issue_certificate(uuid) from public, anon, authenticated;
revoke all on function private.verify_certificate(text) from public, anon, authenticated;
revoke all on function private.record_floq_auth_event(text) from public, anon, authenticated;

create or replace function public.issue_certificate(p_attempt_id uuid)
returns public.certificates
language sql
security definer
set search_path = ''
as $$ select private.issue_certificate(p_attempt_id); $$;
revoke all on function public.issue_certificate(uuid) from public, anon;
grant execute on function public.issue_certificate(uuid) to authenticated;

create or replace function public.verify_certificate(p_certificate_code text)
returns table(valid boolean,certificate_code text,student_name text,exam_title text,score numeric,max_score numeric,issued_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$ select * from private.verify_certificate(p_certificate_code); $$;
revoke all on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon, authenticated;

create or replace function public.record_floq_auth_event(p_action text)
returns void
language sql
security definer
set search_path = ''
as $$ select private.record_floq_auth_event(p_action); $$;
revoke all on function public.record_floq_auth_event(text) from public, anon;
grant execute on function public.record_floq_auth_event(text) to authenticated;

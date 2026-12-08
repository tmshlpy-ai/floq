-- Only the narrowly scoped private lookup runs with elevated privileges.
create or replace function public.verify_certificate(p_certificate_code text)
returns table(valid boolean,certificate_code text,student_name text,exam_title text,score numeric,max_score numeric,issued_at timestamptz)
language sql stable security invoker set search_path=''
as $$ select * from private.verify_certificate(p_certificate_code); $$;
grant usage on schema private to anon;
grant execute on function private.verify_certificate(text) to anon;
revoke all on function public.verify_certificate(text) from public,authenticated;
grant execute on function public.verify_certificate(text) to anon;
-- Fix integer division in certificate eligibility and add safe public verification.
create or replace function public.issue_certificate(p_attempt_id uuid)
returns public.certificates
language plpgsql security definer set search_path=public,private as $$
declare a public.attempts%rowtype; p public.profiles%rowtype; e public.exams%rowtype; c public.certificates%rowtype;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select * into a from public.attempts where id=p_attempt_id and student_id=auth.uid();
 if not found then raise exception 'Attempt not found'; end if;
 if a.status<>'graded' or a.score is null or coalesce(a.max_score,0)<=0 then raise exception 'Attempt is not graded'; end if;
 if a.score::numeric / a.max_score::numeric < 0.60 then raise exception 'A score of at least 60 percent is required'; end if;
 select * into p from public.profiles where id=auth.uid();
 select * into e from public.exams where id=a.exam_id;
 insert into public.certificates(attempt_id,student_id,exam_id,certificate_code,student_name,exam_title,score,max_score)
 values(a.id,auth.uid(),a.exam_id,'FLOQ-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)),coalesce(nullif(p.display_name,''),'طالب فلوك'),e.title,a.score,a.max_score)
 on conflict(attempt_id) do update set attempt_id=excluded.attempt_id returning * into c;
 return c;
end $$;
revoke all on function public.issue_certificate(uuid) from public,anon;
grant execute on function public.issue_certificate(uuid) to authenticated;

create or replace function public.verify_certificate(p_certificate_code text)
returns table(valid boolean,certificate_code text,student_name text,exam_title text,score numeric,max_score numeric,issued_at timestamptz)
language sql stable security definer set search_path=public as $$
 select true,c.certificate_code,c.student_name,c.exam_title,c.score,c.max_score,c.issued_at
 from public.certificates c where upper(c.certificate_code)=upper(trim(p_certificate_code)) limit 1;
$$;
revoke all on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon,authenticated;

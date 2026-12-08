-- FLOQ completion: certificates and audit events.
create table if not exists public.certificates (
 id uuid primary key default gen_random_uuid(),
 attempt_id uuid not null unique references public.attempts(id) on delete restrict,
 student_id uuid not null references public.profiles(id) on delete restrict,
 exam_id uuid not null references public.exams(id) on delete restrict,
 certificate_code text not null unique,
 student_name text not null,
 exam_title text not null,
 score numeric not null,
 max_score numeric not null,
 issued_at timestamptz not null default now()
);
create index if not exists certificates_student_issued_idx on public.certificates(student_id,issued_at desc);
alter table public.certificates enable row level security;
create policy "students read own certificates" on public.certificates for select to authenticated using(student_id=auth.uid());
create policy "teachers read certificates for own exams" on public.certificates for select to authenticated using (
 exists(select 1 from public.exams e where e.id=certificates.exam_id and e.teacher_id=auth.uid())
 or exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin')
);
revoke all on public.certificates from anon;
grant select on public.certificates to authenticated;
create or replace function public.issue_certificate(p_attempt_id uuid)
returns public.certificates language plpgsql security definer set search_path=public,private as $$
declare a public.attempts%rowtype; p public.profiles%rowtype; e public.exams%rowtype; c public.certificates%rowtype;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select * into a from public.attempts where id=p_attempt_id and student_id=auth.uid();
 if not found or a.status<>'graded' or a.score is null or coalesce(a.max_score,0)<=0 then raise exception 'Attempt is not graded'; end if;
 if a.score/a.max_score<0.60 then raise exception 'A score of at least 60 percent is required'; end if;
 select * into p from public.profiles where id=auth.uid();
 select * into e from public.exams where id=a.exam_id;
 insert into public.certificates(attempt_id,student_id,exam_id,certificate_code,student_name,exam_title,score,max_score)
 values(a.id,auth.uid(),a.exam_id,'FLOQ-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)),coalesce(nullif(p.display_name,''),'طالب فلوك'),e.title,a.score,a.max_score)
 on conflict(attempt_id) do update set attempt_id=excluded.attempt_id returning * into c;
 return c;
end $$;
revoke all on function public.issue_certificate(uuid) from public,anon;
grant execute on function public.issue_certificate(uuid) to authenticated;

create or replace function private.record_floq_audit_event()
returns trigger language plpgsql security definer set search_path=public,private as $$
declare actor uuid; entity uuid; action_name text; meta jsonb:='{}'::jsonb;
begin
 actor:=auth.uid();
 if tg_table_name='attempts' then
  entity:=coalesce(new.id,old.id);
  if tg_op='INSERT' then action_name:='attempt_started'; meta:=jsonb_build_object('exam_id',new.exam_id,'status',new.status);
  elsif old.status is distinct from new.status then action_name:='attempt_status_changed'; meta:=jsonb_build_object('exam_id',new.exam_id,'from',old.status,'to',new.status,'score',new.score);
  else return coalesce(new,old); end if;
 elsif tg_table_name='answers' then
  entity:=coalesce(new.id,old.id); action_name:=case when tg_op='INSERT' then 'answer_saved' else 'answer_updated' end;
  meta:=jsonb_build_object('attempt_id',coalesce(new.attempt_id,old.attempt_id),'question_id',coalesce(new.question_id,old.question_id));
 elsif tg_table_name='exams' then
  entity:=coalesce(new.id,old.id); action_name:=case when tg_op='INSERT' then 'exam_created' when old.status is distinct from new.status then 'exam_status_changed' else 'exam_updated' end;
  meta:=jsonb_build_object('title',coalesce(new.title,old.title),'status',coalesce(new.status,old.status)); actor:=coalesce(actor,new.teacher_id,old.teacher_id);
 else return coalesce(new,old); end if;
 insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata) values(actor,action_name,tg_table_name,entity,meta);
 return coalesce(new,old);
end $$;
drop trigger if exists floq_audit_attempts on public.attempts;
create trigger floq_audit_attempts after insert or update on public.attempts for each row execute function private.record_floq_audit_event();
drop trigger if exists floq_audit_answers on public.answers;
create trigger floq_audit_answers after insert or update on public.answers for each row execute function private.record_floq_audit_event();
drop trigger if exists floq_audit_exams on public.exams;
create trigger floq_audit_exams after insert or update on public.exams for each row execute function private.record_floq_audit_event();
create index if not exists audit_logs_actor_created_idx on public.audit_logs(actor_id,created_at desc);
create index if not exists attempts_student_submitted_idx on public.attempts(student_id,submitted_at desc);
create index if not exists attempts_exam_status_idx on public.attempts(exam_id,status);

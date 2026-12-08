-- Typed question model and secure private answer specifications.
alter table public.questions
 add column if not exists question_type text not null default 'multiple_choice'
 check (question_type in ('multiple_choice','true_false','short_answer','essay','matching'));
alter table public.answers
 add column if not exists answer_text text,
 add column if not exists answer_json jsonb,
 add column if not exists awarded_points numeric(9,2),
 add column if not exists grading_status text not null default 'auto_graded'
 check (grading_status in ('auto_graded','pending_manual','manually_graded'));
create table if not exists private.question_answer_specs (
 question_id uuid primary key references public.questions(id) on delete cascade,
 answer_spec jsonb not null,
 updated_at timestamptz not null default now()
);
alter table private.question_answer_specs enable row level security;
revoke all on private.question_answer_specs from anon,authenticated,public;

create or replace function private.set_question_answer_spec(p_question_id uuid,p_answer_spec jsonb)
returns void language plpgsql security definer set search_path=''
as $$
declare v_type text;
begin
 if (select auth.uid()) is null or not (select private.is_teacher_or_admin()) then raise exception 'Teacher access required'; end if;
 select q.question_type into v_type from public.questions q join public.question_banks qb on qb.id=q.bank_id
 where q.id=p_question_id and (qb.teacher_id=(select auth.uid()) or (select private.is_admin()));
 if not found then raise exception 'Question not found or not owned by this teacher'; end if;
 if exists(select 1 from public.exam_questions eq join public.attempts a on a.exam_id=eq.exam_id where eq.question_id=p_question_id) then
  raise exception 'Answer key is locked after students start an exam';
 end if;
 if p_answer_spec is null or jsonb_typeof(p_answer_spec)<>'object' then raise exception 'Answer specification must be a JSON object'; end if;
 if v_type='true_false' and coalesce(p_answer_spec->>'correct','') not in ('true','false') then raise exception 'True/false answer must be true or false';
 elsif v_type='short_answer' and (jsonb_typeof(p_answer_spec->'accepted')<>'array' or jsonb_array_length(p_answer_spec->'accepted')=0) then raise exception 'Short answer requires accepted answers';
 elsif v_type='matching' and (jsonb_typeof(p_answer_spec->'pairs')<>'object' or p_answer_spec->'pairs'='{}'::jsonb) then raise exception 'Matching requires pairs';
 elsif v_type='essay' and length(coalesce(p_answer_spec->>'rubric',''))>10000 then raise exception 'Rubric is too long';
 end if;
 insert into private.question_answer_specs(question_id,answer_spec,updated_at) values(p_question_id,p_answer_spec,now())
 on conflict(question_id) do update set answer_spec=excluded.answer_spec,updated_at=now();
end;
$$;
revoke all on function private.set_question_answer_spec(uuid,jsonb) from public,anon;
grant execute on function private.set_question_answer_spec(uuid,jsonb) to authenticated;
create or replace function public.set_question_answer_spec(p_question_id uuid,p_answer_spec jsonb)
returns void language sql security invoker set search_path=''
as $$ select private.set_question_answer_spec(p_question_id,p_answer_spec); $$;
revoke all on function public.set_question_answer_spec(uuid,jsonb) from public,anon;
grant execute on function public.set_question_answer_spec(uuid,jsonb) to authenticated;

create or replace function private.guard_answer_write()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_attempt public.attempts%rowtype; v_duration integer;
begin
 select a.* into v_attempt from public.attempts a where a.id=new.attempt_id for update;
 if not found or v_attempt.student_id<>(select auth.uid()) or v_attempt.status<>'in_progress' or v_attempt.submitted_at is not null then raise exception 'Attempt is not editable'; end if;
 select e.duration_minutes into v_duration from public.exams e where e.id=v_attempt.exam_id;
 if v_duration is not null and now()>v_attempt.started_at+make_interval(mins=>v_duration) then raise exception 'Exam time has expired'; end if;
 if not exists(select 1 from public.exam_questions eq where eq.exam_id=v_attempt.exam_id and eq.question_id=new.question_id) then raise exception 'Question does not belong to this exam'; end if;
 if new.selected_option_id is not null and not exists(select 1 from public.question_options qo where qo.id=new.selected_option_id and qo.question_id=new.question_id) then raise exception 'Selected option does not belong to this question'; end if;
 if new.answer_text is not null and length(new.answer_text)>20000 then raise exception 'Answer is too long'; end if;
 if new.answer_json is not null and octet_length(new.answer_json::text)>50000 then raise exception 'Structured answer is too large'; end if;
 new.answered_at:=now(); return new;
end;
$$;

create or replace function private.submit_attempt(p_attempt_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_attempt public.attempts%rowtype; v_duration integer; v_expired boolean:=false; v_status public.attempt_status;
 v_submitted_at timestamptz:=now(); v_score numeric(9,2):=0; v_max_score numeric(9,2):=0; v_pending boolean:=false;
 q record; a public.answers%rowtype; spec jsonb; earned numeric(9,2); is_correct boolean; pair_total integer; pair_correct integer;
begin
 if (select auth.uid()) is null or (select private.current_role())<>'student'::public.account_role then raise exception 'Student authentication required'; end if;
 select * into v_attempt from public.attempts where id=p_attempt_id and student_id=(select auth.uid()) for update;
 if not found then raise exception 'Attempt not found'; end if;
 if v_attempt.status<>'in_progress' or v_attempt.submitted_at is not null then raise exception 'Attempt has already been submitted'; end if;
 select duration_minutes into v_duration from public.exams where id=v_attempt.exam_id;
 v_expired:=v_duration is not null and v_submitted_at>=v_attempt.started_at+make_interval(mins=>v_duration);
 for q in select eq.question_id,eq.points,qu.question_type from public.exam_questions eq join public.questions qu on qu.id=eq.question_id where eq.exam_id=v_attempt.exam_id loop
  v_max_score:=v_max_score+q.points; earned:=0; is_correct:=false; spec:='{}'::jsonb;
  select * into a from public.answers where attempt_id=v_attempt.id and question_id=q.question_id;
  select s.answer_spec into spec from private.question_answer_specs s where s.question_id=q.question_id;
  if q.question_type='multiple_choice' then
   select (ak.correct_option_id=a.selected_option_id) into is_correct from private.answer_keys ak where ak.question_id=q.question_id;
   earned:=case when coalesce(is_correct,false) then q.points else 0 end;
  elsif q.question_type='true_false' then
   is_correct:=lower(trim(coalesce(a.answer_text,'')))=lower(spec->>'correct'); earned:=case when is_correct then q.points else 0 end;
  elsif q.question_type='short_answer' then
   select exists(select 1 from jsonb_array_elements_text(coalesce(spec->'accepted','[]'::jsonb)) x where lower(trim(x))=lower(trim(coalesce(a.answer_text,'')))) into is_correct;
   earned:=case when is_correct then q.points else 0 end;
  elsif q.question_type='matching' then
   pair_total:=jsonb_object_length(coalesce(spec->'pairs','{}'::jsonb));
   select count(*) into pair_correct from jsonb_each_text(coalesce(spec->'pairs','{}'::jsonb)) expected(k,v) where coalesce(a.answer_json->>expected.k,'')=expected.v;
   is_correct:=pair_total>0 and pair_correct=pair_total; earned:=case when pair_total>0 then round(q.points*pair_correct/pair_total,2) else 0 end;
  elsif q.question_type='essay' then v_pending:=true; update public.answers set grading_status='pending_manual',awarded_points=null where attempt_id=v_attempt.id and question_id=q.question_id;
  end if;
  if q.question_type<>'essay' then v_score:=v_score+earned; update public.answers set grading_status='auto_graded',awarded_points=earned where attempt_id=v_attempt.id and question_id=q.question_id; end if;
 end loop;
 if v_max_score<=0 then raise exception 'This exam has no scored questions'; end if;
 v_status:=case when v_expired then 'expired'::public.attempt_status when v_pending then 'submitted'::public.attempt_status else 'graded'::public.attempt_status end;
 update public.attempts set status=v_status,submitted_at=v_submitted_at,score=v_score,max_score=v_max_score where id=v_attempt.id;
 return jsonb_build_object('attempt_id',v_attempt.id,'status',v_status::text,'score',v_score,'max_score',v_max_score,'submitted_at',v_submitted_at);
end;
$$;
revoke all on function private.submit_attempt(uuid) from public,anon;
grant execute on function private.submit_attempt(uuid) to authenticated;
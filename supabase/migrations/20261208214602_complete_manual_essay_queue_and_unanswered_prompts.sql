alter table public.answers add column if not exists teacher_feedback text;

create or replace function private.submit_attempt(p_attempt_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_attempt public.attempts%rowtype; v_duration integer; v_expired boolean:=false; v_submitted_at timestamptz:=now();
 v_score numeric(9,2):=0; v_max_score numeric(9,2):=0; v_pending boolean:=false;
 q record; a public.answers%rowtype; spec jsonb; earned numeric(9,2); is_correct boolean; pair_total integer; pair_correct integer;
begin
 if (select auth.uid()) is null or (select private.current_role())<>'student'::public.account_role then raise exception 'Student authentication required'; end if;
 select * into v_attempt from public.attempts where id=p_attempt_id and student_id=(select auth.uid()) for update;
 if not found then raise exception 'Attempt not found'; end if;
 if v_attempt.status<>'in_progress' or v_attempt.submitted_at is not null then raise exception 'Attempt has already been submitted'; end if;
 select duration_minutes into v_duration from public.exams where id=v_attempt.exam_id;
 v_expired:=v_duration is not null and v_submitted_at>=v_attempt.started_at+make_interval(mins=>v_duration);
 insert into public.answers(attempt_id,question_id)
 select v_attempt.id,eq.question_id from public.exam_questions eq join public.questions qu on qu.id=eq.question_id and qu.question_type='essay'
 where eq.exam_id=v_attempt.exam_id and not exists(select 1 from public.answers a0 where a0.attempt_id=v_attempt.id and a0.question_id=eq.question_id);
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
 update public.attempts set status=case when v_expired then 'expired'::public.attempt_status when v_pending then 'submitted'::public.attempt_status else 'graded'::public.attempt_status end,
 submitted_at=v_submitted_at,score=v_score,max_score=v_max_score where id=v_attempt.id;
 return jsonb_build_object('attempt_id',v_attempt.id,'status',case when v_expired then 'expired' when v_pending then 'submitted' else 'graded' end,
 'score',v_score,'max_score',v_max_score,'pending_manual',v_pending,'submitted_at',v_submitted_at);
end;
$$;

create or replace function private.grade_essay_answer(p_attempt_id uuid,p_question_id uuid,p_points numeric,p_feedback text default null)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_teacher uuid; v_max numeric; v_total numeric; v_pending integer;
begin
 if (select auth.uid()) is null or not (select private.is_teacher_or_admin()) then raise exception 'Teacher access required'; end if;
 select e.teacher_id into v_teacher from public.attempts a join public.exams e on e.id=a.exam_id where a.id=p_attempt_id;
 if not found or (v_teacher<>(select auth.uid()) and not (select private.is_admin())) then raise exception 'Attempt not found or not owned by this teacher'; end if;
 select eq.points into v_max from public.attempts a join public.exam_questions eq on eq.exam_id=a.exam_id and eq.question_id=p_question_id where a.id=p_attempt_id;
 if not found then raise exception 'Question does not belong to this attempt'; end if;
 if p_points is null or p_points<0 or p_points>v_max then raise exception 'Awarded points must be between zero and question points'; end if;
 update public.answers set awarded_points=p_points,grading_status='manually_graded',teacher_feedback=left(coalesce(p_feedback,''),5000)
 where attempt_id=p_attempt_id and question_id=p_question_id and grading_status='pending_manual';
 if not found then raise exception 'Pending essay answer not found'; end if;
 select coalesce(sum(coalesce(a.awarded_points,0)),0),count(*) filter(where a.grading_status='pending_manual') into v_total,v_pending
 from public.answers a where a.attempt_id=p_attempt_id;
 update public.attempts set score=v_total,status=case when v_pending=0 then 'graded'::public.attempt_status else 'submitted'::public.attempt_status end where id=p_attempt_id;
 return jsonb_build_object('attempt_id',p_attempt_id,'score',v_total,'pending_manual',v_pending);
end;
$$;

create or replace function private.teacher_pending_essay_answers()
returns table(attempt_id uuid,question_id uuid,student_name text,exam_title text,question_body text,answer_text text,points numeric)
language sql stable security definer set search_path=''
as $$
 select a.attempt_id,a.question_id,coalesce(p.display_name,'طالب'),e.title,q.body,a.answer_text,eq.points
 from public.answers a join public.attempts at on at.id=a.attempt_id join public.exams e on e.id=at.exam_id
 join public.exam_questions eq on eq.exam_id=at.exam_id and eq.question_id=a.question_id join public.questions q on q.id=a.question_id
 left join public.profiles p on p.id=at.student_id
 where a.grading_status='pending_manual' and (e.teacher_id=(select auth.uid()) or (select private.is_admin()))
 order by at.submitted_at asc;
$$;
revoke all on function private.teacher_pending_essay_answers() from public,anon;
grant execute on function private.teacher_pending_essay_answers() to authenticated;
create or replace function public.teacher_pending_essay_answers()
returns table(attempt_id uuid,question_id uuid,student_name text,exam_title text,question_body text,answer_text text,points numeric)
language sql security invoker set search_path=''
as $$ select * from private.teacher_pending_essay_answers(); $$;
revoke all on function public.teacher_pending_essay_answers() from public,anon;
grant execute on function public.teacher_pending_essay_answers() to authenticated;
revoke all on function private.submit_attempt(uuid) from public,anon;
grant execute on function private.submit_attempt(uuid) to authenticated;
revoke all on function private.grade_essay_answer(uuid,uuid,numeric,text) from public,anon;
grant execute on function private.grade_essay_answer(uuid,uuid,numeric,text) to authenticated;
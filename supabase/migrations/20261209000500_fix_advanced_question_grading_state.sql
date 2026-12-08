-- Fix answer-row state handling and reject malformed advanced answer specifications.
create or replace function private.set_question_answer_spec(p_question_id uuid,p_answer_spec jsonb)
returns void language plpgsql security definer set search_path=''
as $$
declare v_type text; v_config jsonb; v_count integer;
begin
 if (select auth.uid()) is null or not (select private.is_teacher_or_admin()) then raise exception 'Teacher access required'; end if;
 select q.question_type,q.question_config into v_type,v_config from public.questions q join public.question_banks qb on qb.id=q.bank_id where q.id=p_question_id and (qb.teacher_id=(select auth.uid()) or (select private.is_admin()));
 if not found then raise exception 'Question not found or not owned by this teacher'; end if;
 if exists(select 1 from public.exam_questions eq join public.attempts a on a.exam_id=eq.exam_id where eq.question_id=p_question_id) then raise exception 'Answer key is locked after students start an exam'; end if;
 if p_answer_spec is null or jsonb_typeof(p_answer_spec)<>'object' then raise exception 'Answer specification must be a JSON object'; end if;
 if v_type='true_false' and coalesce(p_answer_spec->>'correct','') not in ('true','false') then raise exception 'True/false answer must be true or false';
 elsif v_type='short_answer' and (jsonb_typeof(p_answer_spec->'accepted') is distinct from 'array' or coalesce(jsonb_array_length(p_answer_spec->'accepted'),0)=0) then raise exception 'Short answer requires accepted answers';
 elsif v_type='matching' and (jsonb_typeof(p_answer_spec->'pairs') is distinct from 'object' or p_answer_spec->'pairs'='{}'::jsonb) then raise exception 'Matching requires pairs';
 elsif v_type='essay' and length(coalesce(p_answer_spec->>'rubric',''))>10000 then raise exception 'Rubric is too long';
 elsif v_type='fill_blank' then
  if jsonb_typeof(p_answer_spec->'accepted_blanks') is distinct from 'array' or coalesce(jsonb_array_length(p_answer_spec->'accepted_blanks'),0)<1 then raise exception 'Fill blank requires accepted answers for each blank'; end if;
  if exists(select 1 from jsonb_array_elements(p_answer_spec->'accepted_blanks') item where jsonb_typeof(item)<>'array' or jsonb_array_length(item)=0) then raise exception 'Every blank must have at least one accepted answer'; end if;
  if coalesce((v_config->>'blank_count')::integer,0)<>jsonb_array_length(p_answer_spec->'accepted_blanks') then raise exception 'Blank count does not match the public question configuration'; end if;
 elsif v_type='ordering' then
  if jsonb_typeof(p_answer_spec->'correct_order') is distinct from 'array' or coalesce(jsonb_array_length(p_answer_spec->'correct_order'),0)<2 then raise exception 'Ordering requires at least two ordered items'; end if;
  if jsonb_typeof(v_config->'order_items') is distinct from 'array' or jsonb_array_length(v_config->'order_items')<>jsonb_array_length(p_answer_spec->'correct_order') then raise exception 'Public ordering items do not match the answer key'; end if;
  select count(distinct value) into v_count from jsonb_array_elements_text(p_answer_spec->'correct_order') items(value);
  if v_count<>jsonb_array_length(p_answer_spec->'correct_order') then raise exception 'Ordering items must be unique'; end if;
  if exists(select 1 from jsonb_array_elements_text(p_answer_spec->'correct_order') expected(value) where not (v_config->'order_items' ? expected.value)) then raise exception 'Public ordering items must contain every answer-key item'; end if;
 elsif v_type='multiple_select' then
  if jsonb_typeof(p_answer_spec->'correct_option_ids') is distinct from 'array' or coalesce(jsonb_array_length(p_answer_spec->'correct_option_ids'),0)<1 then raise exception 'Select at least one correct option'; end if;
  select count(distinct value) into v_count from jsonb_array_elements_text(p_answer_spec->'correct_option_ids') items(value);
  if v_count<>jsonb_array_length(p_answer_spec->'correct_option_ids') then raise exception 'Correct option IDs must be unique'; end if;
  if exists(select 1 from jsonb_array_elements_text(p_answer_spec->'correct_option_ids') selected(value) where not exists(select 1 from public.question_options qo where qo.id=selected.value::uuid and qo.question_id=p_question_id)) then raise exception 'Every correct option must belong to this question'; end if;
 end if;
 insert into private.question_answer_specs(question_id,answer_spec,updated_at) values(p_question_id,p_answer_spec,now()) on conflict(question_id) do update set answer_spec=excluded.answer_spec,updated_at=now();
end;
$$;
create or replace function private.submit_attempt(p_attempt_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_attempt public.attempts%rowtype; v_duration integer; v_expired boolean:=false; v_status public.attempt_status; v_submitted_at timestamptz:=now(); v_score numeric(9,2):=0; v_max_score numeric(9,2):=0; v_pending boolean:=false; q record; a public.answers%rowtype; spec jsonb; earned numeric(9,2); is_correct boolean; pair_total integer; pair_correct integer; v_has_answer boolean;
begin
 if (select auth.uid()) is null or (select private.current_role())<>'student'::public.account_role then raise exception 'Student authentication required'; end if;
 select * into v_attempt from public.attempts where id=p_attempt_id and student_id=(select auth.uid()) for update;
 if not found then raise exception 'Attempt not found'; end if;
 if v_attempt.status<>'in_progress' or v_attempt.submitted_at is not null then raise exception 'Attempt has already been submitted'; end if;
 select duration_minutes into v_duration from public.exams where id=v_attempt.exam_id;
 v_expired:=v_duration is not null and v_submitted_at>=v_attempt.started_at+make_interval(mins=>v_duration);
 for q in select eq.question_id,eq.points,qu.question_type from public.exam_questions eq join public.questions qu on qu.id=eq.question_id where eq.exam_id=v_attempt.exam_id loop
  v_max_score:=v_max_score+q.points; earned:=0; is_correct:=false; spec:='{}'::jsonb;
  select * into a from public.answers where attempt_id=v_attempt.id and question_id=q.question_id; v_has_answer:=found;
  select s.answer_spec into spec from private.question_answer_specs s where s.question_id=q.question_id;
  if q.question_type='multiple_choice' then select (ak.correct_option_id=a.selected_option_id) into is_correct from private.answer_keys ak where ak.question_id=q.question_id; earned:=case when coalesce(is_correct,false) then q.points else 0 end;
  elsif q.question_type='true_false' then is_correct:=lower(trim(coalesce(a.answer_text,'')))=lower(spec->>'correct'); earned:=case when is_correct then q.points else 0 end;
  elsif q.question_type='short_answer' then select exists(select 1 from jsonb_array_elements_text(coalesce(spec->'accepted','[]'::jsonb)) accepted(value) where lower(trim(accepted.value))=lower(trim(coalesce(a.answer_text,'')))) into is_correct; earned:=case when is_correct then q.points else 0 end;
  elsif q.question_type='matching' then select count(*) into pair_total from jsonb_object_keys(coalesce(spec->'pairs','{}'::jsonb)); select count(*) into pair_correct from jsonb_each_text(coalesce(spec->'pairs','{}'::jsonb)) expected(k,v) where coalesce(a.answer_json->>expected.k,'')=expected.v; is_correct:=pair_total>0 and pair_correct=pair_total; earned:=case when pair_total>0 then round(q.points*pair_correct/pair_total,2) else 0 end;
  elsif q.question_type='fill_blank' then
   pair_total:=jsonb_array_length(coalesce(spec->'accepted_blanks','[]'::jsonb));
   select count(*) into pair_correct from jsonb_array_elements(coalesce(a.answer_json,'[]'::jsonb)) with ordinality actual(value,ord) join jsonb_array_elements(spec->'accepted_blanks') with ordinality expected(accepted,ord) using(ord)
   where exists(select 1 from jsonb_array_elements_text(expected.accepted) accepted_value(value) where lower(trim(accepted_value.value))=lower(trim(actual.value #>> '{}')));
   is_correct:=pair_total>0 and pair_correct=pair_total; earned:=case when pair_total>0 then round(q.points*pair_correct/pair_total,2) else 0 end;
  elsif q.question_type='ordering' then is_correct:=coalesce(a.answer_json,'null'::jsonb)=coalesce(spec->'correct_order','[]'::jsonb); earned:=case when is_correct then q.points else 0 end;
  elsif q.question_type='multiple_select' then
   pair_total:=jsonb_array_length(coalesce(spec->'correct_option_ids','[]'::jsonb));
   select count(*) into pair_correct from jsonb_array_elements_text(coalesce(spec->'correct_option_ids','[]'::jsonb)) expected(value) where exists(select 1 from jsonb_array_elements_text(coalesce(a.answer_json,'[]'::jsonb)) actual(value) where actual.value=expected.value);
   is_correct:=pair_total>0 and pair_correct=pair_total and jsonb_array_length(coalesce(a.answer_json,'[]'::jsonb))=pair_total; earned:=case when is_correct then q.points else 0 end;
  elsif q.question_type='essay' then v_pending:=true; if not v_has_answer then insert into public.answers(attempt_id,question_id,grading_status,awarded_points) values(v_attempt.id,q.question_id,'pending_manual',null); else update public.answers set grading_status='pending_manual',awarded_points=null where attempt_id=v_attempt.id and question_id=q.question_id; end if;
  end if;
  if q.question_type<>'essay' then v_score:=v_score+earned; if v_has_answer then update public.answers set grading_status='auto_graded',awarded_points=earned where attempt_id=v_attempt.id and question_id=q.question_id; end if; end if;
 end loop;
 if v_max_score<=0 then raise exception 'This exam has no scored questions'; end if;
 v_status:=case when v_expired then 'expired'::public.attempt_status when v_pending then 'submitted'::public.attempt_status else 'graded'::public.attempt_status end;
 update public.attempts set status=v_status,submitted_at=v_submitted_at,score=v_score,max_score=v_max_score where id=v_attempt.id;
 return jsonb_build_object('attempt_id',v_attempt.id,'status',v_status::text,'score',v_score,'max_score',v_max_score,'submitted_at',v_submitted_at,'pending_manual',v_pending);
end;
$$;
revoke all on function private.submit_attempt(uuid) from public,anon;
grant execute on function private.submit_attempt(uuid) to authenticated;

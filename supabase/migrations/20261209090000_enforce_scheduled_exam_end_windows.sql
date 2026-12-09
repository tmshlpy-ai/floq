CREATE OR REPLACE FUNCTION private.guard_answer_write()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_attempt public.attempts%rowtype; v_duration integer; v_exam_ends_at timestamptz; v_question_type text; v_question_config jsonb; v_count integer;
begin
 -- A teacher may only finalize an essay that is awaiting manual grading.
 if tg_op='UPDATE'
    and old.grading_status='pending_manual'
    and new.grading_status='manually_graded'
    and new.attempt_id=old.attempt_id
    and new.question_id=old.question_id
    and new.selected_option_id is not distinct from old.selected_option_id
    and new.answer_text is not distinct from old.answer_text
    and new.answer_json is not distinct from old.answer_json
    and new.answered_at is not distinct from old.answered_at
    and new.id=old.id
    and exists(select 1 from public.attempts a join public.exams e on e.id=a.exam_id
      where a.id=old.attempt_id and (e.teacher_id=(select auth.uid()) or (select private.is_admin())))
    and (select private.is_teacher_or_admin()) then
  return new;
 end if;

 select a.* into v_attempt from public.attempts a where a.id=new.attempt_id for update;
 if not found or v_attempt.student_id<>(select auth.uid()) or v_attempt.status<>'in_progress' or v_attempt.submitted_at is not null then raise exception 'Attempt is not editable'; end if;
 select e.duration_minutes,e.ends_at into v_duration,v_exam_ends_at from public.exams e where e.id=v_attempt.exam_id;
 if v_duration is not null and now()>=v_attempt.started_at+make_interval(mins=>v_duration) then raise exception 'Exam time has expired'; end if;
 if v_exam_ends_at is not null and now()>=v_exam_ends_at then raise exception 'Exam window has closed'; end if;
 if not exists(select 1 from public.exam_questions eq where eq.exam_id=v_attempt.exam_id and eq.question_id=new.question_id) then raise exception 'Question does not belong to this exam'; end if;
 if new.selected_option_id is not null and not exists(select 1 from public.question_options qo where qo.id=new.selected_option_id and qo.question_id=new.question_id) then raise exception 'Selected option does not belong to this question'; end if;
 if new.answer_text is not null and length(new.answer_text)>20000 then raise exception 'Answer is too long'; end if;
 if new.answer_json is not null and octet_length(new.answer_json::text)>50000 then raise exception 'Structured answer is too large'; end if;
 select q.question_type,q.question_config into v_question_type,v_question_config from public.questions q where q.id=new.question_id;
 if v_question_type in ('fill_blank','ordering','multiple_select') then
  if new.answer_json is null or jsonb_typeof(new.answer_json) is distinct from 'array' then raise exception 'This question requires a structured answer'; end if;
  if new.answer_text is not null or new.selected_option_id is not null then raise exception 'Structured answers cannot include other answer fields'; end if;
  if v_question_type='fill_blank' then
   if jsonb_array_length(new.answer_json)<>coalesce((v_question_config->>'blank_count')::integer,0) then raise exception 'Answer count does not match the number of blanks'; end if;
   if exists(select 1 from jsonb_array_elements(new.answer_json) item where jsonb_typeof(item)<>'string' or length(item #>> '{}')>2000) then raise exception 'Each blank answer must be text of at most 2000 characters'; end if;
  elsif v_question_type='ordering' then
   if jsonb_array_length(new.answer_json)<>jsonb_array_length(coalesce(v_question_config->'order_items','[]'::jsonb)) then raise exception 'Ordering answer must contain every item'; end if;
   select count(distinct value) into v_count from jsonb_array_elements_text(new.answer_json) items(value);
   if v_count<>jsonb_array_length(new.answer_json) then raise exception 'Ordering answer contains duplicate items'; end if;
   if exists(select 1 from jsonb_array_elements_text(new.answer_json) item(value) where not (v_question_config->'order_items' ? item.value)) then raise exception 'Ordering answer contains an unknown item'; end if;
  elsif v_question_type='multiple_select' then
   select count(distinct value) into v_count from jsonb_array_elements_text(new.answer_json) items(value);
   if v_count<>jsonb_array_length(new.answer_json) then raise exception 'Selected options must be unique'; end if;
   if exists(select 1 from jsonb_array_elements_text(new.answer_json) selected(value)
     where not exists(select 1 from public.question_options qo where qo.id=selected.value::uuid and qo.question_id=new.question_id)) then raise exception 'Selected option does not belong to this question'; end if;
  end if;
 end if;
 new.answered_at:=now();
 return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.submit_attempt(p_attempt_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_attempt public.attempts%rowtype;v_duration integer;v_exam_ends_at timestamptz;v_expired boolean:=false;v_status public.attempt_status;
 v_submitted_at timestamptz:=now();v_score numeric(9,2):=0;v_max_score numeric(9,2):=0;v_pending boolean:=false;
 q record;a public.answers%rowtype;spec jsonb;earned numeric(9,2);is_correct boolean;
 pair_total integer;pair_correct integer;v_has_answer boolean;
begin
 if (select auth.uid()) is null or (select private.current_role())<>'student'::public.account_role then raise exception 'Student authentication required';end if;
 select * into v_attempt from public.attempts where id=p_attempt_id and student_id=(select auth.uid()) for update;
 if not found then raise exception 'Attempt not found';end if;
 if v_attempt.status<>'in_progress' or v_attempt.submitted_at is not null then
  select exists(select 1 from public.answers where attempt_id=v_attempt.id and grading_status='pending_manual') into v_pending;
  return jsonb_build_object('attempt_id',v_attempt.id,'status',v_attempt.status::text,'score',v_attempt.score,'max_score',v_attempt.max_score,'submitted_at',v_attempt.submitted_at,'pending_manual',v_pending,'already_submitted',true);
 end if;
 select duration_minutes,ends_at into v_duration,v_exam_ends_at from public.exams where id=v_attempt.exam_id;
 v_expired:=(v_duration is not null and v_submitted_at>=v_attempt.started_at+make_interval(mins=>v_duration)) or (v_exam_ends_at is not null and v_submitted_at>=v_exam_ends_at);
 for q in select eq.question_id,eq.points,qu.question_type from public.exam_questions eq join public.questions qu on qu.id=eq.question_id where eq.exam_id=v_attempt.exam_id loop
  v_max_score:=v_max_score+q.points;earned:=0;is_correct:=false;spec:='{}'::jsonb;
  select * into a from public.answers where attempt_id=v_attempt.id and question_id=q.question_id;
  v_has_answer:=found;
  select s.answer_spec into spec from private.question_answer_specs s where s.question_id=q.question_id;
  if q.question_type='multiple_choice' then
   select (ak.correct_option_id=a.selected_option_id) into is_correct from private.answer_keys ak where ak.question_id=q.question_id;
   earned:=case when coalesce(is_correct,false) then q.points else 0 end;
  elsif q.question_type='true_false' then
   is_correct:=lower(trim(coalesce(a.answer_text,'')))=lower(spec->>'correct');earned:=case when is_correct then q.points else 0 end;
  elsif q.question_type='short_answer' then
   select exists(select 1 from jsonb_array_elements_text(coalesce(spec->'accepted','[]'::jsonb)) accepted(value) where lower(trim(accepted.value))=lower(trim(coalesce(a.answer_text,'')))) into is_correct;
   earned:=case when is_correct then q.points else 0 end;
  elsif q.question_type='matching' then
   select count(*) into pair_total from jsonb_object_keys(coalesce(spec->'pairs','{}'::jsonb));
   select count(*) into pair_correct from jsonb_each_text(coalesce(spec->'pairs','{}'::jsonb)) expected(k,v) where coalesce(a.answer_json->>expected.k,'')=expected.v;
   is_correct:=pair_total>0 and pair_correct=pair_total;earned:=case when pair_total>0 then round(q.points*pair_correct/pair_total,2) else 0 end;
  elsif q.question_type='fill_blank' then
   pair_total:=jsonb_array_length(coalesce(spec->'accepted_blanks','[]'::jsonb));
   select count(*) into pair_correct from jsonb_array_elements(coalesce(a.answer_json,'[]'::jsonb)) with ordinality actual(value,ord)
   join jsonb_array_elements(spec->'accepted_blanks') with ordinality expected(accepted,ord) using(ord)
   where exists(select 1 from jsonb_array_elements_text(expected.accepted) accepted_value(value) where lower(trim(accepted_value.value))=lower(trim(actual.value #>> '{}')));
   is_correct:=pair_total>0 and pair_correct=pair_total;earned:=case when pair_total>0 then round(q.points*pair_correct/pair_total,2) else 0 end;
  elsif q.question_type='ordering' then
   is_correct:=coalesce(a.answer_json,'null'::jsonb)=coalesce(spec->'correct_order','[]'::jsonb);earned:=case when is_correct then q.points else 0 end;
  elsif q.question_type='multiple_select' then
   pair_total:=jsonb_array_length(coalesce(spec->'correct_option_ids','[]'::jsonb));
   select count(*) into pair_correct from jsonb_array_elements_text(coalesce(spec->'correct_option_ids','[]'::jsonb)) expected(value)
   where exists(select 1 from jsonb_array_elements_text(coalesce(a.answer_json,'[]'::jsonb)) actual(value) where actual.value=expected.value);
   is_correct:=pair_total>0 and pair_correct=pair_total and jsonb_array_length(coalesce(a.answer_json,'[]'::jsonb))=pair_total;earned:=case when is_correct then q.points else 0 end;
  elsif q.question_type='essay' then
   v_pending:=true;
   if not v_has_answer then insert into public.answers(attempt_id,question_id,grading_status,awarded_points) values(v_attempt.id,q.question_id,'pending_manual',null);
   else update public.answers set grading_status='pending_manual',awarded_points=null where attempt_id=v_attempt.id and question_id=q.question_id;end if;
  end if;
  if q.question_type<>'essay' then
   v_score:=v_score+earned;
   if v_has_answer then update public.answers set grading_status='auto_graded',awarded_points=earned where attempt_id=v_attempt.id and question_id=q.question_id;end if;
  end if;
 end loop;
 if v_max_score<=0 then raise exception 'This exam has no scored questions';end if;
 v_status:=case when v_expired then 'expired'::public.attempt_status when v_pending then 'submitted'::public.attempt_status else 'graded'::public.attempt_status end;
 update public.attempts set status=v_status,submitted_at=v_submitted_at,score=v_score,max_score=v_max_score where id=v_attempt.id;
 return jsonb_build_object('attempt_id',v_attempt.id,'status',v_status::text,'score',v_score,'max_score',v_max_score,'submitted_at',v_submitted_at,'pending_manual',v_pending,'already_submitted',false);
end;$function$
;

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
 if v_duration is not null and now()>=v_attempt.started_at+make_interval(mins=>v_duration)+interval '15 minutes' then raise exception 'Exam time and offline sync grace have expired'; end if;
 if v_exam_ends_at is not null and now()>=v_exam_ends_at+interval '15 minutes' then raise exception 'Exam window and offline sync grace have closed'; end if;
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

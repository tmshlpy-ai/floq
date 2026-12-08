create or replace function private.guard_answer_write()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_attempt public.attempts%rowtype; v_duration integer;
begin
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
 select e.duration_minutes into v_duration from public.exams e where e.id=v_attempt.exam_id;
 if v_duration is not null and now()>v_attempt.started_at+make_interval(mins=>v_duration) then raise exception 'Exam time has expired'; end if;
 if not exists(select 1 from public.exam_questions eq where eq.exam_id=v_attempt.exam_id and eq.question_id=new.question_id) then raise exception 'Question does not belong to this exam'; end if;
 if new.selected_option_id is not null and not exists(select 1 from public.question_options qo where qo.id=new.selected_option_id and qo.question_id=new.question_id) then raise exception 'Selected option does not belong to this question'; end if;
 if new.answer_text is not null and length(new.answer_text)>20000 then raise exception 'Answer is too long'; end if;
 if new.answer_json is not null and octet_length(new.answer_json::text)>50000 then raise exception 'Structured answer is too large'; end if;
 new.answered_at:=now(); return new;
end;
$$;
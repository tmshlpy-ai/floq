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
 update public.answers set awarded_points=p_points,grading_status='manually_graded'
 where attempt_id=p_attempt_id and question_id=p_question_id and grading_status='pending_manual';
 if not found then raise exception 'Pending essay answer not found'; end if;
 select coalesce(sum(coalesce(a.awarded_points,0)),0),count(*) filter(where a.grading_status='pending_manual') into v_total,v_pending
 from public.answers a where a.attempt_id=p_attempt_id;
 update public.attempts set score=v_total,status=case when v_pending=0 then 'graded'::public.attempt_status else 'submitted'::public.attempt_status end where id=p_attempt_id;
 return jsonb_build_object('attempt_id',p_attempt_id,'score',v_total,'pending_manual',v_pending);
end;
$$;
revoke all on function private.grade_essay_answer(uuid,uuid,numeric,text) from public,anon;
grant execute on function private.grade_essay_answer(uuid,uuid,numeric,text) to authenticated;
create or replace function public.grade_essay_answer(p_attempt_id uuid,p_question_id uuid,p_points numeric,p_feedback text default null)
returns jsonb language sql security invoker set search_path=''
as $$ select private.grade_essay_answer(p_attempt_id,p_question_id,p_points,p_feedback); $$;
revoke all on function public.grade_essay_answer(uuid,uuid,numeric,text) from public,anon;
grant execute on function public.grade_essay_answer(uuid,uuid,numeric,text) to authenticated;
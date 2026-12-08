-- Add secure RPC operations for answer-key management, exam submission, and class enrollment.
alter table public.classes alter column join_code set default upper(substr(encode(gen_random_bytes(6),'hex'),1,8));
update public.classes set join_code=upper(substr(encode(gen_random_bytes(6),'hex'),1,8)) where join_code is null;
alter table public.classes alter column join_code set not null;

create or replace function public.set_question_answer_key(p_question_id uuid,p_correct_option_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if (select auth.uid()) is null or not (select private.is_teacher_or_admin()) then raise exception 'Teacher access required'; end if;
 if not exists(select 1 from public.questions q join public.question_banks qb on qb.id=q.bank_id where q.id=p_question_id and (qb.teacher_id=(select auth.uid()) or (select private.is_admin()))) then raise exception 'Question not found or not owned by this teacher'; end if;
 if not exists(select 1 from public.question_options qo where qo.id=p_correct_option_id and qo.question_id=p_question_id) then raise exception 'Correct option must belong to the question'; end if;
 if exists(select 1 from public.exam_questions eq join public.attempts a on a.exam_id=eq.exam_id where eq.question_id=p_question_id) then raise exception 'Answer key is locked after students start an exam'; end if;
 insert into private.answer_keys(question_id,correct_option_id) values(p_question_id,p_correct_option_id)
 on conflict(question_id) do update set correct_option_id=excluded.correct_option_id;
end; $$;
revoke all on function public.set_question_answer_key(uuid,uuid) from public,anon;
grant execute on function public.set_question_answer_key(uuid,uuid) to authenticated;

create or replace function public.submit_attempt(p_attempt_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_attempt public.attempts%rowtype; v_score numeric(9,2); v_max_score numeric(9,2);
begin
 if (select auth.uid()) is null or (select private.current_role())<>'student'::public.account_role then raise exception 'Student authentication required'; end if;
 select * into v_attempt from public.attempts where id=p_attempt_id and student_id=(select auth.uid()) for update;
 if not found then raise exception 'Attempt not found'; end if;
 if v_attempt.status<>'in_progress' or v_attempt.submitted_at is not null then raise exception 'Attempt has already been submitted'; end if;
 select coalesce(sum(case when ak.correct_option_id=a.selected_option_id then eq.points else 0 end),0),coalesce(sum(eq.points),0)
 into v_score,v_max_score
 from public.exam_questions eq
 left join public.answers a on a.attempt_id=v_attempt.id and a.question_id=eq.question_id
 left join private.answer_keys ak on ak.question_id=eq.question_id
 where eq.exam_id=v_attempt.exam_id;
 if v_max_score<=0 then raise exception 'This exam has no scored questions'; end if;
 update public.attempts set status='graded',submitted_at=now(),score=v_score,max_score=v_max_score where id=v_attempt.id;
 return jsonb_build_object('attempt_id',v_attempt.id,'status','graded','score',v_score,'max_score',v_max_score,'submitted_at',now());
end; $$;
revoke all on function public.submit_attempt(uuid) from public,anon;
grant execute on function public.submit_attempt(uuid) to authenticated;

create or replace function public.join_class_by_code(p_join_code text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_class public.classes%rowtype; v_grade uuid;
begin
 if (select auth.uid()) is null or (select private.current_role())<>'student'::public.account_role then raise exception 'Student account required'; end if;
 select grade_id into v_grade from public.profiles where id=(select auth.uid());
 select * into v_class from public.classes where join_code=upper(trim(p_join_code)) for update;
 if not found then raise exception 'Invalid class code'; end if;
 if v_class.grade_id is distinct from v_grade then raise exception 'This class is for a different grade'; end if;
 insert into public.class_members(class_id,student_id) values(v_class.id,(select auth.uid())) on conflict(class_id,student_id) do nothing;
 return v_class.id;
end; $$;
revoke all on function public.join_class_by_code(text) from public,anon;
grant execute on function public.join_class_by_code(text) to authenticated;

create or replace function private.student_mistake_review_impl()
returns table(attempt_id uuid,exam_title text,submitted_at timestamptz,question_id uuid,question_text text,question_type text,difficulty smallint,points numeric,awarded_points numeric,student_answer text,correct_answer text,explanation text,teacher_feedback text)
language plpgsql security definer set search_path='' as $$
begin
 if (select auth.uid()) is null or (select private.current_role())<>'student'::public.account_role then raise exception 'Student access required';end if;
 return query
 select a.id,e.title,a.submitted_at,q.id,q.body,q.question_type,q.difficulty,eq.points,coalesce(ans.awarded_points,0),
  coalesce(sel.body,ans.answer_text,ans.answer_json::text,''),
  case when q.question_type='multiple_choice' then cor.body
       when q.question_type='true_false' then coalesce(spec.answer_spec->>'correct','')
       when q.question_type='short_answer' then coalesce((spec.answer_spec->'accepted')::text,'')
       when q.question_type='matching' then coalesce((spec.answer_spec->'pairs')::text,'')
       else coalesce(spec.answer_spec::text,'') end,
  q.explanation,ans.teacher_feedback
 from public.attempts a
 join public.exams e on e.id=a.exam_id
 join public.exam_questions eq on eq.exam_id=a.exam_id
 join public.questions q on q.id=eq.question_id
 left join public.answers ans on ans.attempt_id=a.id and ans.question_id=q.id
 left join public.question_options sel on sel.id=ans.selected_option_id
 left join private.answer_keys ak on ak.question_id=q.id
 left join public.question_options cor on cor.id=ak.correct_option_id
 left join private.question_answer_specs spec on spec.question_id=q.id
 where a.student_id=(select auth.uid()) and a.status='graded' and a.submitted_at is not null
  and coalesce(ans.awarded_points,0)<eq.points
 order by a.submitted_at desc,q.sort_order;
end;$$;
create or replace function public.student_mistake_review()
returns table(attempt_id uuid,exam_title text,submitted_at timestamptz,question_id uuid,question_text text,question_type text,difficulty smallint,points numeric,awarded_points numeric,student_answer text,correct_answer text,explanation text,teacher_feedback text)
language sql security invoker set search_path='' as $$ select * from private.student_mistake_review_impl(); $$;
revoke all on function private.student_mistake_review_impl() from public,anon;
grant execute on function private.student_mistake_review_impl() to authenticated;
revoke all on function public.student_mistake_review() from public,anon;
grant execute on function public.student_mistake_review() to authenticated;
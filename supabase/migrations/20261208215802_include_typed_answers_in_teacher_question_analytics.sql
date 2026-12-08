create or replace function private.teacher_exam_question_analytics(p_exam_id uuid)
returns table(question_id uuid,question_text text,difficulty smallint,points numeric,response_count bigint,correct_count bigint,accuracy_percent numeric)
language plpgsql security definer set search_path=''
as $$
begin
 if (select auth.uid()) is null or not (select private.is_teacher_or_admin()) then raise exception 'Teacher access required'; end if;
 if not exists(select 1 from public.exams e where e.id=p_exam_id and (e.teacher_id=(select auth.uid()) or (select private.is_admin()))) then
  raise exception 'Exam not found or not owned by this teacher';
 end if;
 return query
 select q.id,q.body,q.difficulty,eq.points,
  count(distinct a.id) filter(where ans.id is not null and (
   (q.question_type='multiple_choice' and ans.selected_option_id is not null)
   or (q.question_type in ('true_false','short_answer','essay') and nullif(trim(ans.answer_text),'') is not null)
   or (q.question_type='matching' and ans.answer_json is not null and ans.answer_json<>'{}'::jsonb)
  ))::bigint,
  count(distinct a.id) filter(where ans.id is not null and (
   (q.question_type='multiple_choice' and ans.selected_option_id is not null)
   or (q.question_type in ('true_false','short_answer','essay') and nullif(trim(ans.answer_text),'') is not null)
   or (q.question_type='matching' and ans.answer_json is not null and ans.answer_json<>'{}'::jsonb)
  ) and coalesce(ans.awarded_points,0)>=eq.points)::bigint,
  case when count(distinct a.id) filter(where ans.id is not null and (
   (q.question_type='multiple_choice' and ans.selected_option_id is not null)
   or (q.question_type in ('true_false','short_answer','essay') and nullif(trim(ans.answer_text),'') is not null)
   or (q.question_type='matching' and ans.answer_json is not null and ans.answer_json<>'{}'::jsonb)
  ))=0 then 0::numeric
  else round(100.0*count(distinct a.id) filter(where ans.id is not null and (
   (q.question_type='multiple_choice' and ans.selected_option_id is not null)
   or (q.question_type in ('true_false','short_answer','essay') and nullif(trim(ans.answer_text),'') is not null)
   or (q.question_type='matching' and ans.answer_json is not null and ans.answer_json<>'{}'::jsonb)
  ) and coalesce(ans.awarded_points,0)>=eq.points)/
  count(distinct a.id) filter(where ans.id is not null and (
   (q.question_type='multiple_choice' and ans.selected_option_id is not null)
   or (q.question_type in ('true_false','short_answer','essay') and nullif(trim(ans.answer_text),'') is not null)
   or (q.question_type='matching' and ans.answer_json is not null and ans.answer_json<>'{}'::jsonb)
  )),1) end
 from public.exam_questions eq join public.questions q on q.id=eq.question_id
 left join public.attempts a on a.exam_id=eq.exam_id and a.submitted_at is not null
 left join public.answers ans on ans.attempt_id=a.id and ans.question_id=eq.question_id
 where eq.exam_id=p_exam_id
 group by q.id,q.body,q.difficulty,eq.points,eq.sort_order
 order by eq.sort_order;
end;
$$;
revoke all on function private.teacher_exam_question_analytics(uuid) from public,anon;
grant execute on function private.teacher_exam_question_analytics(uuid) to authenticated;
create or replace function public.teacher_exam_question_analytics(p_exam_id uuid)
returns table(question_id uuid,question_text text,difficulty smallint,points numeric,response_count bigint,correct_count bigint,accuracy_percent numeric)
language sql security invoker set search_path=''
as $$ select * from private.teacher_exam_question_analytics(p_exam_id); $$;
revoke all on function public.teacher_exam_question_analytics(uuid) from public,anon;
grant execute on function public.teacher_exam_question_analytics(uuid) to authenticated;
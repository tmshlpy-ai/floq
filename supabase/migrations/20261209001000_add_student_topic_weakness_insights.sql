-- Student-only topic weakness analysis, grouped by subject, grade, and question bank.
create or replace function public.student_learning_insights()
returns table(grade_name text,subject_name text,topic_name text,response_count bigint,weak_count bigint,accuracy_percent numeric)
language plpgsql security definer set search_path=''
as $$
begin
 if (select auth.uid()) is null or (select private.current_role())<>'student'::public.account_role then raise exception 'Student authentication required'; end if;
 return query
 with response_rows as (
  select coalesce(g.name,'غير محدد')::text as grade_name,coalesce(s.name,'غير محددة')::text as subject_name,qb.title::text as topic_name,
         eq.points::numeric as points,coalesce(ans.awarded_points,0)::numeric as earned,
         (ans.id is not null and (ans.selected_option_id is not null or nullif(trim(ans.answer_text),'') is not null or (ans.answer_json is not null and ans.answer_json not in ('{}'::jsonb,'[]'::jsonb)))) as answered
  from public.attempts a join public.exam_questions eq on eq.exam_id=a.exam_id join public.questions q on q.id=eq.question_id join public.question_banks qb on qb.id=q.bank_id
  left join public.subjects s on s.id=qb.subject_id left join public.grades g on g.id=qb.grade_id left join public.answers ans on ans.attempt_id=a.id and ans.question_id=q.id
  where a.student_id=(select auth.uid()) and a.status='graded' and a.submitted_at is not null
 )
 select rr.grade_name,rr.subject_name,rr.topic_name,count(*) filter(where rr.answered)::bigint,
        count(*) filter(where rr.answered and rr.earned<rr.points)::bigint,
        coalesce(round(100.0*(sum(rr.earned) filter(where rr.answered))/nullif(sum(rr.points) filter(where rr.answered),0),1),0)::numeric
 from response_rows rr group by rr.grade_name,rr.subject_name,rr.topic_name
 order by count(*) filter(where rr.answered and rr.earned<rr.points) desc,coalesce(round(100.0*(sum(rr.earned) filter(where rr.answered))/nullif(sum(rr.points) filter(where rr.answered),0),1),0) asc,rr.topic_name;
end;
$$;
revoke all on function public.student_learning_insights() from public,anon;
grant execute on function public.student_learning_insights() to authenticated;
comment on function public.student_learning_insights() is 'Returns only the authenticated student own weak topics grouped by grade, subject, and question bank.';

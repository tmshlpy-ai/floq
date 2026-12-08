create or replace function private.parent_child_summaries_impl()
returns table(student_id uuid,student_name text,grade_name text,exam_attempts bigint,graded_exams bigint,average_percent numeric,assignments_submitted bigint,last_exam_at timestamptz)
language plpgsql security definer set search_path='' as $$
begin
 if (select auth.uid()) is null or (select private.current_role())<>'parent'::public.account_role then raise exception 'Parent access required';end if;
 return query
 select p.id,p.display_name,coalesce(g.name,'غير محدد'),coalesce(a.exam_attempts,0),coalesce(a.graded_exams,0),a.average_percent,coalesce(s.assignments_submitted,0),a.last_exam_at
 from public.parent_child_links l
 join public.profiles p on p.id=l.student_id
 left join public.grades g on g.id=p.grade_id
 left join lateral (
  select count(*)::bigint exam_attempts,count(*) filter(where at.status='graded')::bigint graded_exams,
   round(avg(case when at.status='graded' and at.max_score>0 then 100.0*at.score/at.max_score end),1)::numeric average_percent,
   max(at.submitted_at) last_exam_at
  from public.attempts at where at.student_id=p.id
 ) a on true
 left join lateral (
  select count(*)::bigint assignments_submitted from public.assignment_submissions asub where asub.student_id=p.id
 ) s on true
 where l.parent_id=(select auth.uid()) order by p.display_name;
end;$$;
revoke all on function private.parent_child_summaries_impl() from public,anon;
grant execute on function private.parent_child_summaries_impl() to authenticated;
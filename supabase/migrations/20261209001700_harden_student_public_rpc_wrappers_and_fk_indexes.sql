-- Move user-callable privileged routines behind invoker wrappers and index new foreign keys.
create index if not exists assignments_subject_id_idx on public.assignments(subject_id);
create index if not exists learning_challenges_grade_id_idx on public.learning_challenges(grade_id);
create index if not exists learning_resources_subject_id_idx on public.learning_resources(subject_id);
create index if not exists notifications_actor_id_idx on public.notifications(actor_id);
create index if not exists student_activity_events_resource_id_idx on public.student_activity_events(resource_id);
create index if not exists student_resource_progress_resource_id_idx on public.student_resource_progress(resource_id);

create or replace function private.join_learning_challenge_impl(p_challenge_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare c public.learning_challenges%rowtype;v_grade uuid;
begin
 if (select auth.uid()) is null or (select private.current_role())<>'student'::public.account_role then raise exception 'Student authentication required';end if;
 select grade_id into v_grade from public.profiles where id=(select auth.uid());
 select * into c from public.learning_challenges where id=p_challenge_id and is_published and starts_at<=now() and ends_at>=now() and (grade_id is null or grade_id=v_grade);
 if not found then raise exception 'Challenge is not available for your grade or is outside its active period';end if;
 insert into public.challenge_participants(challenge_id,student_id) values(p_challenge_id,(select auth.uid())) on conflict(challenge_id,student_id) do nothing;
 perform private.refresh_student_challenge_progress((select auth.uid()));return true;
end;$$;
create or replace function private.set_leaderboard_opt_in_impl(p_enabled boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if (select auth.uid()) is null or (select private.current_role())<>'student'::public.account_role then raise exception 'Student authentication required';end if;
 update public.profiles set leaderboard_opt_in=coalesce(p_enabled,false) where id=(select auth.uid());return coalesce(p_enabled,false);
end;$$;
create or replace function private.student_leaderboard_impl(p_limit integer default 20)
returns table(rank_position bigint,student_name text,total_points bigint,is_self boolean)
language plpgsql security definer set search_path='' as $$
declare v_grade_id uuid;
begin
 if (select auth.uid()) is null or (select private.current_role())<>'student'::public.account_role then raise exception 'Student authentication required';end if;
 select grade_id into v_grade_id from public.profiles where id=(select auth.uid());
 return query with totals as (
  select p.id,coalesce(nullif(trim(p.display_name),''),'طالب') as student_name,coalesce(sum(sp.points),0)::bigint as total_points
  from public.profiles p left join public.student_points sp on sp.student_id=p.id
  where p.role='student'::public.account_role and p.leaderboard_opt_in=true and p.grade_id is not distinct from v_grade_id group by p.id,p.display_name
 ),ranked as (select row_number() over(order by t.total_points desc,t.student_name asc) as rank_position,t.id,t.student_name,t.total_points from totals t)
 select r.rank_position,r.student_name,r.total_points,(r.id=(select auth.uid())) from ranked r order by r.rank_position limit greatest(1,least(coalesce(p_limit,20),50));
end;$$;
create or replace function private.student_learning_insights_impl()
returns table(grade_name text,subject_name text,topic_name text,response_count bigint,weak_count bigint,accuracy_percent numeric)
language plpgsql security definer set search_path='' as $$
begin
 if (select auth.uid()) is null or (select private.current_role())<>'student'::public.account_role then raise exception 'Student authentication required';end if;
 return query with response_rows as (
  select coalesce(g.name,'غير محدد')::text as grade_name,coalesce(s.name,'غير محددة')::text as subject_name,qb.title::text as topic_name,eq.points::numeric as points,coalesce(ans.awarded_points,0)::numeric as earned,
   (ans.id is not null and (ans.selected_option_id is not null or nullif(trim(ans.answer_text),'') is not null or (ans.answer_json is not null and ans.answer_json not in ('{}'::jsonb,'[]'::jsonb)))) as answered
  from public.attempts a join public.exam_questions eq on eq.exam_id=a.exam_id join public.questions q on q.id=eq.question_id join public.question_banks qb on qb.id=q.bank_id
  left join public.subjects s on s.id=qb.subject_id left join public.grades g on g.id=qb.grade_id left join public.answers ans on ans.attempt_id=a.id and ans.question_id=q.id
  where a.student_id=(select auth.uid()) and a.status='graded' and a.submitted_at is not null
 )
 select rr.grade_name,rr.subject_name,rr.topic_name,count(*) filter(where rr.answered)::bigint,count(*) filter(where rr.answered and rr.earned<rr.points)::bigint,
  coalesce(round(100.0*(sum(rr.earned) filter(where rr.answered))/nullif(sum(rr.points) filter(where rr.answered),0),1),0)::numeric
 from response_rows rr group by rr.grade_name,rr.subject_name,rr.topic_name
 order by count(*) filter(where rr.answered and rr.earned<rr.points) desc,coalesce(round(100.0*(sum(rr.earned) filter(where rr.answered))/nullif(sum(rr.points) filter(where rr.answered),0),1),0) asc,rr.topic_name;
end;$$;

create or replace function public.join_learning_challenge(p_challenge_id uuid) returns boolean language sql security invoker set search_path='' as $$ select private.join_learning_challenge_impl(p_challenge_id); $$;
create or replace function public.set_leaderboard_opt_in(p_enabled boolean) returns boolean language sql security invoker set search_path='' as $$ select private.set_leaderboard_opt_in_impl(p_enabled); $$;
create or replace function public.student_leaderboard(p_limit integer default 20) returns table(rank_position bigint,student_name text,total_points bigint,is_self boolean) language sql security invoker set search_path='' as $$ select * from private.student_leaderboard_impl(p_limit); $$;
create or replace function public.student_learning_insights() returns table(grade_name text,subject_name text,topic_name text,response_count bigint,weak_count bigint,accuracy_percent numeric) language sql security invoker set search_path='' as $$ select * from private.student_learning_insights_impl(); $$;

revoke all on function private.join_learning_challenge_impl(uuid) from public,anon;revoke all on function private.set_leaderboard_opt_in_impl(boolean) from public,anon;revoke all on function private.student_leaderboard_impl(integer) from public,anon;revoke all on function private.student_learning_insights_impl() from public,anon;
grant execute on function private.join_learning_challenge_impl(uuid) to authenticated;grant execute on function private.set_leaderboard_opt_in_impl(boolean) to authenticated;grant execute on function private.student_leaderboard_impl(integer) to authenticated;grant execute on function private.student_learning_insights_impl() to authenticated;
revoke all on function public.join_learning_challenge(uuid) from public,anon;revoke all on function public.set_leaderboard_opt_in(boolean) from public,anon;revoke all on function public.student_leaderboard(integer) from public,anon;revoke all on function public.student_learning_insights() from public,anon;
grant execute on function public.join_learning_challenge(uuid) to authenticated;grant execute on function public.set_leaderboard_opt_in(boolean) to authenticated;grant execute on function public.student_leaderboard(integer) to authenticated;grant execute on function public.student_learning_insights() to authenticated;

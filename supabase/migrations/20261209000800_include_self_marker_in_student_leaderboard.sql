drop function if exists public.student_leaderboard(integer);
create function public.student_leaderboard(p_limit integer default 20)
returns table(rank_position bigint,student_name text,total_points bigint,is_self boolean)
language plpgsql security definer set search_path=''
as $$
declare v_grade_id uuid;
begin
 if (select auth.uid()) is null or (select private.current_role())<>'student'::public.account_role then raise exception 'Student authentication required'; end if;
 select grade_id into v_grade_id from public.profiles where id=(select auth.uid());
 return query with totals as (
  select p.id,coalesce(nullif(trim(p.display_name),''),'طالب') as student_name,coalesce(sum(sp.points),0)::bigint as total_points
  from public.profiles p left join public.student_points sp on sp.student_id=p.id
  where p.role='student'::public.account_role and p.leaderboard_opt_in=true and p.grade_id is not distinct from v_grade_id group by p.id,p.display_name
 ), ranked as (select row_number() over(order by t.total_points desc,t.student_name asc) as rank_position,t.id,t.student_name,t.total_points from totals t)
 select r.rank_position,r.student_name,r.total_points,(r.id=(select auth.uid())) from ranked r order by r.rank_position limit greatest(1,least(coalesce(p_limit,20),50));
end;
$$;
revoke all on function public.student_leaderboard(integer) from public,anon;
grant execute on function public.student_leaderboard(integer) to authenticated;

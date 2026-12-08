-- Privacy-first student points, achievements, and opt-in class leaderboard.
alter table public.profiles add column if not exists leaderboard_opt_in boolean not null default false;
create table public.student_points (
 id uuid primary key default gen_random_uuid(), student_id uuid not null references public.profiles(id) on delete cascade,
 source_attempt_id uuid not null unique references public.attempts(id) on delete restrict,
 points integer not null check(points>=0 and points<=100), reason text not null default 'exam_completion', created_at timestamptz not null default now()
);
create index student_points_student_created_idx on public.student_points(student_id,created_at desc);
create table public.student_achievements (
 id uuid primary key default gen_random_uuid(), student_id uuid not null references public.profiles(id) on delete cascade,
 achievement_key text not null check(achievement_key in ('first_exam','high_score','five_exams')),
 title text not null, description text not null, icon text not null default '🏅', awarded_at timestamptz not null default now(),
 unique(student_id,achievement_key)
);
create index student_achievements_student_idx on public.student_achievements(student_id,awarded_at desc);
alter table public.student_points enable row level security;
alter table public.student_achievements enable row level security;
grant select on public.student_points,public.student_achievements to authenticated;
revoke insert,update,delete on public.student_points,public.student_achievements from authenticated,anon;
create policy "students read own points" on public.student_points for select to authenticated using(student_id=(select auth.uid()) or (select private.is_admin()));
create policy "students read own achievements" on public.student_achievements for select to authenticated using(student_id=(select auth.uid()) or (select private.is_admin()));
create or replace function private.award_student_progress_points()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_completed integer; v_points integer;
begin
 if new.status<>'graded' or new.submitted_at is null or new.max_score is null or new.max_score<=0 then return new; end if;
 if tg_op='UPDATE' and old.status='graded' then return new; end if;
 v_points:=greatest(0,least(100,round(100*coalesce(new.score,0)/new.max_score)::integer));
 insert into public.student_points(student_id,source_attempt_id,points,reason) values(new.student_id,new.id,v_points,'exam_completion') on conflict(source_attempt_id) do nothing;
 select count(*) into v_completed from public.attempts a where a.student_id=new.student_id and a.status='graded' and a.submitted_at is not null;
 if v_completed>=1 then insert into public.student_achievements(student_id,achievement_key,title,description,icon) values(new.student_id,'first_exam','أول إنجاز','أكملت أول اختبار وصححت محاولتك بنجاح.','🎯') on conflict(student_id,achievement_key) do nothing; end if;
 if new.max_score>0 and coalesce(new.score,0)/new.max_score>=0.90 then insert into public.student_achievements(student_id,achievement_key,title,description,icon) values(new.student_id,'high_score','متفوق','حققت 90% أو أكثر في أحد الاختبارات.','⭐') on conflict(student_id,achievement_key) do nothing; end if;
 if v_completed>=5 then insert into public.student_achievements(student_id,achievement_key,title,description,icon) values(new.student_id,'five_exams','مثابر','أكملت خمسة اختبارات مصححة.','🏆') on conflict(student_id,achievement_key) do nothing; end if;
 return new;
end;
$$;
revoke all on function private.award_student_progress_points() from public,anon,authenticated;
drop trigger if exists award_student_progress_points on public.attempts;
create trigger award_student_progress_points after insert or update of status,score,max_score,submitted_at on public.attempts for each row execute function private.award_student_progress_points();
create or replace function public.set_leaderboard_opt_in(p_enabled boolean)
returns boolean language plpgsql security definer set search_path=''
as $$
begin
 if (select auth.uid()) is null or (select private.current_role())<>'student'::public.account_role then raise exception 'Student authentication required'; end if;
 update public.profiles set leaderboard_opt_in=coalesce(p_enabled,false) where id=(select auth.uid());
 return coalesce(p_enabled,false);
end;
$$;
revoke all on function public.set_leaderboard_opt_in(boolean) from public,anon;
grant execute on function public.set_leaderboard_opt_in(boolean) to authenticated;
create or replace function public.student_leaderboard(p_limit integer default 20)
returns table(rank_position bigint,student_name text,total_points bigint)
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
 ), ranked as (select row_number() over(order by t.total_points desc,t.student_name asc) as rank_position,t.student_name,t.total_points from totals t)
 select r.rank_position,r.student_name,r.total_points from ranked r order by r.rank_position limit greatest(1,least(coalesce(p_limit,20),50));
end;
$$;
revoke all on function public.student_leaderboard(integer) from public,anon;
grant execute on function public.student_leaderboard(integer) to authenticated;
comment on column public.profiles.leaderboard_opt_in is 'Students are excluded from class leaderboards unless they explicitly opt in.';

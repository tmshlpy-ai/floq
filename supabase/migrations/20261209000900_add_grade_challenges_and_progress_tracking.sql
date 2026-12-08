-- Teacher-created challenges with private participation and automatically refreshed progress.
create table public.learning_challenges (
 id uuid primary key default gen_random_uuid(), teacher_id uuid not null references public.profiles(id) on delete restrict,
 grade_id uuid references public.grades(id) on delete set null, title text not null check(length(trim(title)) between 3 and 160),
 description text not null, metric text not null check(metric in ('points','graded_exams')),
 goal_value integer not null check(goal_value>0 and goal_value<=100000), starts_at timestamptz not null, ends_at timestamptz not null,
 is_published boolean not null default false, created_at timestamptz not null default now(), check(ends_at>starts_at)
);
create index learning_challenges_active_idx on public.learning_challenges(is_published,starts_at,ends_at,grade_id);
create index learning_challenges_teacher_idx on public.learning_challenges(teacher_id,created_at desc);
create table public.challenge_participants (
 challenge_id uuid not null references public.learning_challenges(id) on delete cascade, student_id uuid not null references public.profiles(id) on delete cascade,
 joined_at timestamptz not null default now(), progress integer not null default 0 check(progress>=0), completed_at timestamptz,
 primary key(challenge_id,student_id)
);
create index challenge_participants_student_idx on public.challenge_participants(student_id,joined_at desc);
alter table public.learning_challenges enable row level security;
alter table public.challenge_participants enable row level security;
grant select,insert,update,delete on public.learning_challenges to authenticated;
grant select on public.challenge_participants to authenticated;
revoke insert,update,delete on public.challenge_participants from authenticated,anon;
create policy "students and teachers read relevant challenges" on public.learning_challenges for select to authenticated using(
 (is_published and (grade_id is null or grade_id=(select p.grade_id from public.profiles p where p.id=(select auth.uid()))) and (select private.current_role())='student'::public.account_role)
 or (teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin())) or (select private.is_admin()));
create policy "teachers create own challenges" on public.learning_challenges for insert to authenticated with check(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin()));
create policy "teachers update own challenges" on public.learning_challenges for update to authenticated using(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin())) with check(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin()));
create policy "teachers delete own challenges" on public.learning_challenges for delete to authenticated using(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin()));
create policy "students and challenge teachers read participants" on public.challenge_participants for select to authenticated using(
 student_id=(select auth.uid()) or exists(select 1 from public.learning_challenges c where c.id=challenge_id and c.teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin())) or (select private.is_admin()));
create or replace function private.refresh_student_challenge_progress(p_student_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare c record; v_progress integer; v_completed_at timestamptz;
begin
 for c in select cp.challenge_id,cp.completed_at,lc.metric,lc.goal_value,lc.starts_at,lc.ends_at,lc.title from public.challenge_participants cp join public.learning_challenges lc on lc.id=cp.challenge_id where cp.student_id=p_student_id and lc.is_published loop
  if c.metric='points' then select coalesce(sum(sp.points),0)::integer into v_progress from public.student_points sp where sp.student_id=p_student_id and sp.created_at>=c.starts_at and sp.created_at<=c.ends_at;
  else select count(*)::integer into v_progress from public.attempts a where a.student_id=p_student_id and a.status='graded' and a.submitted_at>=c.starts_at and a.submitted_at<=c.ends_at; end if;
  update public.challenge_participants cp set progress=v_progress,completed_at=case when v_progress>=c.goal_value then coalesce(cp.completed_at,now()) else cp.completed_at end where cp.challenge_id=c.challenge_id and cp.student_id=p_student_id returning completed_at into v_completed_at;
  if c.completed_at is null and v_completed_at is not null then insert into public.notifications(recipient_id,title,body,kind,href) values(p_student_id,'اكتمل التحدي: '||c.title,'أحسنت! حققت هدف التحدي. يمكنك مراجعة إنجازك من صفحة التحديات.','general','/student/challenges/') on conflict do nothing; end if;
 end loop;
end;
$$;
revoke all on function private.refresh_student_challenge_progress(uuid) from public,anon,authenticated;
create or replace function private.refresh_challenge_progress_after_points()
returns trigger language plpgsql security definer set search_path=''
as $$ begin perform private.refresh_student_challenge_progress(new.student_id); return new; end; $$;
revoke all on function private.refresh_challenge_progress_after_points() from public,anon,authenticated;
drop trigger if exists refresh_challenge_progress_after_points on public.student_points;
create trigger refresh_challenge_progress_after_points after insert on public.student_points for each row execute function private.refresh_challenge_progress_after_points();
create or replace function public.join_learning_challenge(p_challenge_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $$
declare c public.learning_challenges%rowtype; v_grade uuid;
begin
 if (select auth.uid()) is null or (select private.current_role())<>'student'::public.account_role then raise exception 'Student authentication required'; end if;
 select grade_id into v_grade from public.profiles where id=(select auth.uid());
 select * into c from public.learning_challenges where id=p_challenge_id and is_published and starts_at<=now() and ends_at>=now() and (grade_id is null or grade_id=v_grade);
 if not found then raise exception 'Challenge is not available for your grade or is outside its active period'; end if;
 insert into public.challenge_participants(challenge_id,student_id) values(p_challenge_id,(select auth.uid())) on conflict(challenge_id,student_id) do nothing;
 perform private.refresh_student_challenge_progress((select auth.uid())); return true;
end;
$$;
revoke all on function public.join_learning_challenge(uuid) from public,anon;
grant execute on function public.join_learning_challenge(uuid) to authenticated;
comment on table public.learning_challenges is 'Teacher-published goals for students, grouped by grade and active period.';
comment on table public.challenge_participants is 'Private student challenge membership and progress.';

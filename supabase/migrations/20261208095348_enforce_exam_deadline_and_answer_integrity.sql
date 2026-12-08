-- Enforce exam deadlines at the database boundary and restrict answers to questions in the active exam.
drop policy if exists "students insert answers in own active attempts" on public.answers;
create policy "students insert answers in own active attempts"
on public.answers
for insert
to authenticated
with check (
  exists (
    select 1
    from public.attempts a
    join public.exams e on e.id = a.exam_id
    where a.id = answers.attempt_id
      and a.student_id = (select auth.uid())
      and a.status = 'in_progress'::public.attempt_status
      and a.submitted_at is null
      and (
        e.duration_minutes is null
        or now() < a.started_at + make_interval(mins => e.duration_minutes)
      )
      and exists (
        select 1
        from public.exam_questions eq
        where eq.exam_id = a.exam_id
          and eq.question_id = answers.question_id
      )
  )
);

drop policy if exists "students update answers in own active attempts" on public.answers;
create policy "students update answers in own active attempts"
on public.answers
for update
to authenticated
using (
  exists (
    select 1
    from public.attempts a
    join public.exams e on e.id = a.exam_id
    where a.id = answers.attempt_id
      and a.student_id = (select auth.uid())
      and a.status = 'in_progress'::public.attempt_status
      and a.submitted_at is null
      and (
        e.duration_minutes is null
        or now() < a.started_at + make_interval(mins => e.duration_minutes)
      )
      and exists (
        select 1
        from public.exam_questions eq
        where eq.exam_id = a.exam_id
          and eq.question_id = answers.question_id
      )
  )
)
with check (
  exists (
    select 1
    from public.attempts a
    join public.exams e on e.id = a.exam_id
    where a.id = answers.attempt_id
      and a.student_id = (select auth.uid())
      and a.status = 'in_progress'::public.attempt_status
      and a.submitted_at is null
      and (
        e.duration_minutes is null
        or now() < a.started_at + make_interval(mins => e.duration_minutes)
      )
      and exists (
        select 1
        from public.exam_questions eq
        where eq.exam_id = a.exam_id
          and eq.question_id = answers.question_id
      )
  )
);

create or replace function public.submit_attempt(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt public.attempts%rowtype;
  v_score numeric(9,2);
  v_max_score numeric(9,2);
  v_duration integer;
  v_expired boolean := false;
  v_status public.attempt_status;
  v_submitted_at timestamptz := now();
begin
  if (select auth.uid()) is null
     or (select private.current_role()) <> 'student'::public.account_role then
    raise exception 'Student authentication required';
  end if;

  select *
  into v_attempt
  from public.attempts
  where id = p_attempt_id
    and student_id = (select auth.uid())
  for update;

  if not found then
    raise exception 'Attempt not found';
  end if;

  if v_attempt.status <> 'in_progress'
     or v_attempt.submitted_at is not null then
    raise exception 'Attempt has already been submitted';
  end if;

  select duration_minutes
  into v_duration
  from public.exams
  where id = v_attempt.exam_id;

  v_expired :=
    v_duration is not null
    and v_submitted_at >= v_attempt.started_at + make_interval(mins => v_duration);

  select
    coalesce(sum(case when ak.correct_option_id = a.selected_option_id then eq.points else 0 end), 0),
    coalesce(sum(eq.points), 0)
  into v_score, v_max_score
  from public.exam_questions eq
  left join public.answers a
    on a.attempt_id = v_attempt.id
   and a.question_id = eq.question_id
  left join private.answer_keys ak
    on ak.question_id = eq.question_id
  where eq.exam_id = v_attempt.exam_id;

  if v_max_score <= 0 then
    raise exception 'This exam has no scored questions';
  end if;

  v_status := case
    when v_expired then 'expired'::public.attempt_status
    else 'graded'::public.attempt_status
  end;

  update public.attempts
  set status = v_status,
      submitted_at = v_submitted_at,
      score = v_score,
      max_score = v_max_score
  where id = v_attempt.id;

  return jsonb_build_object(
    'attempt_id', v_attempt.id,
    'status', v_status::text,
    'score', v_score,
    'max_score', v_max_score,
    'submitted_at', v_submitted_at
  );
end;
$$;

revoke all on function public.submit_attempt(uuid) from public, anon;
grant execute on function public.submit_attempt(uuid) to authenticated;

-- Lock exam composition once any student has started an attempt.
drop policy if exists "teachers add own exam questions" on public.exam_questions;
create policy "teachers add own exam questions"
on public.exam_questions
for insert
to authenticated
with check (
  exists (
    select 1
    from public.exams e
    where e.id = exam_questions.exam_id
      and e.teacher_id = (select auth.uid())
  )
  and exists (
    select 1
    from public.questions q
    join public.question_banks qb on qb.id = q.bank_id
    where q.id = exam_questions.question_id
      and qb.teacher_id = (select auth.uid())
  )
  and not exists (
    select 1 from public.attempts a
    where a.exam_id = exam_questions.exam_id
  )
  and (select private.is_teacher_or_admin())
);

drop policy if exists "teachers update own exam questions" on public.exam_questions;
create policy "teachers update own exam questions"
on public.exam_questions
for update
to authenticated
using (
  exists (
    select 1
    from public.exams e
    where e.id = exam_questions.exam_id
      and e.teacher_id = (select auth.uid())
  )
  and exists (
    select 1
    from public.questions q
    join public.question_banks qb on qb.id = q.bank_id
    where q.id = exam_questions.question_id
      and qb.teacher_id = (select auth.uid())
  )
  and not exists (
    select 1 from public.attempts a
    where a.exam_id = exam_questions.exam_id
  )
  and (select private.is_teacher_or_admin())
)
with check (
  exists (
    select 1
    from public.exams e
    where e.id = exam_questions.exam_id
      and e.teacher_id = (select auth.uid())
  )
  and exists (
    select 1
    from public.questions q
    join public.question_banks qb on qb.id = q.bank_id
    where q.id = exam_questions.question_id
      and qb.teacher_id = (select auth.uid())
  )
  and not exists (
    select 1 from public.attempts a
    where a.exam_id = exam_questions.exam_id
  )
  and (select private.is_teacher_or_admin())
);

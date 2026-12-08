-- Restrict attempt and answer writes; enforce exam availability and attempt limits.
revoke insert,update on public.attempts from authenticated;
grant insert(exam_id,student_id) on public.attempts to authenticated;
revoke insert,update on public.answers from authenticated;
grant insert(attempt_id,question_id,selected_option_id) on public.answers to authenticated;
grant update(selected_option_id) on public.answers to authenticated;

create or replace function private.guard_attempt_insert() returns trigger language plpgsql security definer set search_path='' as $$
declare v_exam public.exams%rowtype; v_attempt_count integer; v_grade_id uuid;
begin
 if (select auth.uid()) is null or new.student_id<>(select auth.uid()) then raise exception 'You can only start your own attempt'; end if;
 if (select private.current_role())<>'student'::public.account_role then raise exception 'Only student accounts can start attempts'; end if;
 select * into v_exam from public.exams where id=new.exam_id for update;
 if not found or v_exam.status<>'published' or v_exam.published_at is null then raise exception 'Exam is not available'; end if;
 if v_exam.starts_at is not null and v_exam.starts_at>now() then raise exception 'Exam has not started'; end if;
 if v_exam.ends_at is not null and v_exam.ends_at<=now() then raise exception 'Exam has ended'; end if;
 select p.grade_id into v_grade_id from public.profiles p where p.id=new.student_id;
 if v_exam.grade_id is not null and v_exam.grade_id is distinct from v_grade_id then raise exception 'Exam is not assigned to your grade'; end if;
 if v_exam.class_id is not null and not exists(select 1 from public.class_members cm where cm.class_id=v_exam.class_id and cm.student_id=new.student_id) then raise exception 'You are not a member of this class'; end if;
 select count(*) into v_attempt_count from public.attempts a where a.exam_id=new.exam_id and a.student_id=new.student_id;
 if v_attempt_count>=v_exam.max_attempts then raise exception 'Maximum number of attempts reached'; end if;
 new.status:='in_progress'; new.started_at:=now(); new.submitted_at:=null; new.score:=null; new.max_score:=null;
 return new;
end; $$;
revoke all on function private.guard_attempt_insert() from public,anon,authenticated;
create trigger guard_attempt_insert before insert on public.attempts for each row execute function private.guard_attempt_insert();

create or replace function private.guard_answer_write() returns trigger language plpgsql security definer set search_path='' as $$
declare v_attempt public.attempts%rowtype; v_duration integer;
begin
 select a.* into v_attempt from public.attempts a where a.id=new.attempt_id for update;
 if not found or v_attempt.student_id<>(select auth.uid()) or v_attempt.status<>'in_progress' or v_attempt.submitted_at is not null then raise exception 'Attempt is not editable'; end if;
 select e.duration_minutes into v_duration from public.exams e where e.id=v_attempt.exam_id;
 if v_duration is not null and now()>v_attempt.started_at+make_interval(mins=>v_duration) then raise exception 'Exam time has expired'; end if;
 if not exists(select 1 from public.exam_questions eq where eq.exam_id=v_attempt.exam_id and eq.question_id=new.question_id) then raise exception 'Question does not belong to this exam'; end if;
 if new.selected_option_id is not null and not exists(select 1 from public.question_options qo where qo.id=new.selected_option_id and qo.question_id=new.question_id) then raise exception 'Selected option does not belong to this question'; end if;
 new.answered_at:=now(); return new;
end; $$;
revoke all on function private.guard_answer_write() from public,anon,authenticated;
create trigger guard_answer_write before insert or update on public.answers for each row execute function private.guard_answer_write();

drop policy "questions visible to bank owner or published exam students" on public.questions;
create policy "questions visible to bank owner or assigned students" on public.questions for select to authenticated using(
 exists(select 1 from public.question_banks qb where qb.id=bank_id and qb.teacher_id=(select auth.uid()))
 or exists(select 1 from public.exam_questions eq join public.exams e on e.id=eq.exam_id join public.profiles p on p.id=(select auth.uid())
   where eq.question_id=questions.id and e.status='published' and e.published_at is not null
   and (e.starts_at is null or e.starts_at<=now()) and (e.ends_at is null or e.ends_at>now())
   and (e.grade_id is null or e.grade_id=p.grade_id)
   and (e.class_id is null or exists(select 1 from public.class_members cm where cm.class_id=e.class_id and cm.student_id=p.id))
   and (select private.current_role())='student'::public.account_role)
 or (select private.is_admin())
);

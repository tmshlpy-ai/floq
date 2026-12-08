-- Restrict student-owned updates to answer fields and notification updates to read state.
revoke update on public.notifications from authenticated;
grant update(read_at) on public.notifications to authenticated;
create or replace function private.guard_assignment_submission_write()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_assignment public.assignments%rowtype;
begin
 if tg_op='INSERT' then
  if (select auth.uid()) is null or new.student_id<>(select auth.uid()) or (select private.current_role())<>'student'::public.account_role then raise exception 'Students can only create their own assignment submissions'; end if;
  select * into v_assignment from public.assignments where id=new.assignment_id;
  if not found or not v_assignment.is_published or v_assignment.published_at is null or (v_assignment.due_at is not null and v_assignment.due_at<now()) then raise exception 'Assignment is not accepting submissions'; end if;
  new.score:=null; new.feedback:=null; new.grading_status:='submitted'; return new;
 end if;
 if new.assignment_id is distinct from old.assignment_id or new.student_id is distinct from old.student_id then raise exception 'Submission ownership cannot be changed'; end if;
 if (select private.current_role())='student'::public.account_role then
  if old.student_id<>(select auth.uid()) or new.score is distinct from old.score or new.feedback is distinct from old.feedback or new.grading_status is distinct from old.grading_status then raise exception 'Students may only edit their own ungraded answer'; end if;
  select * into v_assignment from public.assignments where id=old.assignment_id;
  if not found or (v_assignment.due_at is not null and v_assignment.due_at<now()) or old.grading_status<>'submitted' or old.score is not null then raise exception 'This submission is locked'; end if;
  return new;
 end if;
 select * into v_assignment from public.assignments where id=old.assignment_id;
 if not found or (v_assignment.teacher_id<>(select auth.uid()) and not (select private.is_admin())) then raise exception 'Teacher cannot grade this assignment'; end if;
 if new.score is not null and (new.score<0 or new.score>v_assignment.max_points) then raise exception 'Score is outside the assignment range'; end if;
 if new.grading_status='graded' and new.score is null then raise exception 'A graded submission must have a score'; end if;
 return new;
end;
$$;
revoke all on function private.guard_assignment_submission_write() from public,anon,authenticated;
drop trigger if exists guard_assignment_submission_write on public.assignment_submissions;
create trigger guard_assignment_submission_write before insert or update on public.assignment_submissions for each row execute function private.guard_assignment_submission_write();
comment on function private.guard_assignment_submission_write() is 'Enforces student ownership and protects teacher grading fields.';

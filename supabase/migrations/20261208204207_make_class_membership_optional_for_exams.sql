-- Students may access a published exam by grade; class membership is optional.
create or replace function private.can_start_exam(p_exam_id uuid,p_student_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select p_student_id=(select auth.uid()) and exists(
  select 1 from public.profiles p join public.exams e on e.id=p_exam_id
  where p.id=p_student_id and p.role='student'::public.account_role
   and e.status='published'::public.exam_status and e.published_at is not null
   and (e.starts_at is null or e.starts_at<=now()) and (e.ends_at is null or e.ends_at>now())
   and (e.grade_id is null or e.grade_id=p.grade_id)
 );
$$;

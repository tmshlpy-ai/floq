-- Keep privileged implementations outside exposed schemas. Public RPCs are invoker wrappers only.
alter function public.admin_list_users() set schema private;
alter function public.admin_set_user_role(uuid, public.account_role) set schema private;
alter function public.join_class_by_code(text) set schema private;
alter function public.set_question_answer_key(uuid, uuid) set schema private;
alter function public.submit_attempt(uuid) set schema private;
alter function public.teacher_exam_question_analytics(uuid) set schema private;

grant usage on schema private to authenticated;

revoke all on function private.admin_list_users() from public, anon;
revoke all on function private.admin_set_user_role(uuid, public.account_role) from public, anon;
revoke all on function private.join_class_by_code(text) from public, anon;
revoke all on function private.set_question_answer_key(uuid, uuid) from public, anon;
revoke all on function private.submit_attempt(uuid) from public, anon;
revoke all on function private.teacher_exam_question_analytics(uuid) from public, anon;

grant execute on function private.admin_list_users() to authenticated;
grant execute on function private.admin_set_user_role(uuid, public.account_role) to authenticated;
grant execute on function private.join_class_by_code(text) to authenticated;
grant execute on function private.set_question_answer_key(uuid, uuid) to authenticated;
grant execute on function private.submit_attempt(uuid) to authenticated;
grant execute on function private.teacher_exam_question_analytics(uuid) to authenticated;

create or replace function public.admin_list_users()
returns table (
  user_id uuid,
  email text,
  display_name text,
  role public.account_role,
  grade_name text,
  created_at timestamptz
)
language sql
security invoker
set search_path = ''
as $$
  select * from private.admin_list_users();
$$;

create or replace function public.admin_set_user_role(
  p_user_id uuid,
  p_role public.account_role
)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.admin_set_user_role(p_user_id, p_role);
$$;

create or replace function public.join_class_by_code(p_join_code text)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.join_class_by_code(p_join_code);
$$;

create or replace function public.set_question_answer_key(
  p_question_id uuid,
  p_correct_option_id uuid
)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.set_question_answer_key(p_question_id, p_correct_option_id);
$$;

create or replace function public.submit_attempt(p_attempt_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.submit_attempt(p_attempt_id);
$$;

create or replace function public.teacher_exam_question_analytics(p_exam_id uuid)
returns table (
  question_id uuid,
  question_text text,
  difficulty smallint,
  points numeric,
  response_count bigint,
  correct_count bigint,
  accuracy_percent numeric
)
language sql
security invoker
set search_path = ''
as $$
  select * from private.teacher_exam_question_analytics(p_exam_id);
$$;

revoke all on function public.admin_list_users() from public, anon;
revoke all on function public.admin_set_user_role(uuid, public.account_role) from public, anon;
revoke all on function public.join_class_by_code(text) from public, anon;
revoke all on function public.set_question_answer_key(uuid, uuid) from public, anon;
revoke all on function public.submit_attempt(uuid) from public, anon;
revoke all on function public.teacher_exam_question_analytics(uuid) from public, anon;

grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.admin_set_user_role(uuid, public.account_role) to authenticated;
grant execute on function public.join_class_by_code(text) to authenticated;
grant execute on function public.set_question_answer_key(uuid, uuid) to authenticated;
grant execute on function public.submit_attempt(uuid) to authenticated;
grant execute on function public.teacher_exam_question_analytics(uuid) to authenticated;

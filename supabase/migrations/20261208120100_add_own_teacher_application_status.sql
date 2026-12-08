create or replace function public.my_teacher_application_status()
returns text language sql security definer set search_path = ''
as $$ select coalesce((select status from public.teacher_applications where user_id=(select auth.uid())),'none'); $$;
revoke all on function public.my_teacher_application_status() from public, anon;
grant execute on function public.my_teacher_application_status() to authenticated;
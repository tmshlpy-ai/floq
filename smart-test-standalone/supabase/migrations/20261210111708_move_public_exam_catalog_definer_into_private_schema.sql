create or replace function private.get_public_exam_catalog()
returns table(exam_id uuid,title text,description text,grade smallint,duration_minutes integer,subject_name text,question_count bigint)
language sql stable security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select e.id,e.title,e.description,e.grade,e.duration_minutes,s.name,
         (select count(*) from public.questions q where q.exam_id=e.id)
  from public.exams e join public.subjects s on s.id=e.subject_id
  where e.status='published'
    and (e.starts_at is null or e.starts_at<=now())
    and (e.ends_at is null or e.ends_at>now())
  order by e.created_at desc;
$function$;
revoke all on function private.get_public_exam_catalog() from public;
revoke all on function private.get_public_exam_catalog() from authenticated;
grant usage on schema private to anon;
grant execute on function private.get_public_exam_catalog() to anon;
create or replace function public.get_public_exam_catalog()
returns table(exam_id uuid,title text,description text,grade smallint,duration_minutes integer,subject_name text,question_count bigint)
language sql stable security invoker
set search_path = pg_catalog, public, private, pg_temp
as $function$ select * from private.get_public_exam_catalog(); $function$;
revoke all on function public.get_public_exam_catalog() from public;
revoke all on function public.get_public_exam_catalog() from authenticated;
grant execute on function public.get_public_exam_catalog() to anon;

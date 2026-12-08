create or replace function private.parent_child_learning_summaries_impl()
returns table(student_id uuid,lessons_viewed bigint,lessons_completed bigint,favorites_count bigint,last_lesson_viewed timestamptz)
language plpgsql security definer set search_path='' as $$
begin
 if (select auth.uid()) is null or (select private.current_role())<>'parent'::public.account_role then raise exception 'Parent access required';end if;
 return query select l.student_id,count(*) filter(where rp.viewed_at is not null)::bigint,count(*) filter(where rp.completed_at is not null)::bigint,count(*) filter(where rp.is_favorite)::bigint,max(rp.viewed_at)
 from public.parent_child_links l left join public.student_resource_progress rp on rp.student_id=l.student_id
 where l.parent_id=(select auth.uid()) group by l.student_id;
end; $$;
create or replace function public.parent_child_learning_summaries()
returns table(student_id uuid,lessons_viewed bigint,lessons_completed bigint,favorites_count bigint,last_lesson_viewed timestamptz)
language sql security invoker set search_path='' as $$ select * from private.parent_child_learning_summaries_impl(); $$;
revoke all on function private.parent_child_learning_summaries_impl() from public,anon;grant execute on function private.parent_child_learning_summaries_impl() to authenticated;
revoke all on function public.parent_child_learning_summaries() from public,anon;grant execute on function public.parent_child_learning_summaries() to authenticated;
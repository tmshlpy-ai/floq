create or replace function private.issue_parent_link_code_impl()
returns text language plpgsql security definer set search_path='' as $$
declare v_code text;
begin
 if (select auth.uid()) is null or (select private.current_role())<>'student'::public.account_role then raise exception 'Student access required';end if;
 delete from public.parent_link_codes where student_id=(select auth.uid()) and (expires_at<now() or used_at is not null);
 v_code:=upper(encode(extensions.gen_random_bytes(16),'hex'));
 insert into public.parent_link_codes(student_id,code_hash,expires_at) values((select auth.uid()),extensions.digest(v_code,'sha256'),now()+interval '24 hours');
 return v_code;
end;$$;
create or replace function private.link_parent_to_student_impl(p_code text)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_student uuid;v_role public.account_role;
begin
 if (select auth.uid()) is null then raise exception 'Authentication required';end if;
 select role into v_role from public.profiles where id=(select auth.uid()) for update;
 if v_role not in ('student'::public.account_role,'parent'::public.account_role) then raise exception 'This account cannot be used as a parent account';end if;
 if length(coalesce(trim(p_code),''))<>32 then raise exception 'Invalid or expired link code';end if;
 select student_id into v_student from public.parent_link_codes where code_hash=extensions.digest(upper(trim(p_code)),'sha256') and used_at is null and expires_at>now() for update;
 if not found or v_student=(select auth.uid()) then raise exception 'Invalid or expired link code';end if;
 update public.profiles set role='parent'::public.account_role where id=(select auth.uid());
 insert into public.parent_child_links(parent_id,student_id) values((select auth.uid()),v_student) on conflict do nothing;
 update public.parent_link_codes set used_at=now() where code_hash=extensions.digest(upper(trim(p_code)),'sha256');
 return true;
end;$$;
revoke all on function private.issue_parent_link_code_impl() from public,anon;
revoke all on function private.link_parent_to_student_impl(text) from public,anon;
grant execute on function private.issue_parent_link_code_impl() to authenticated;
grant execute on function private.link_parent_to_student_impl(text) to authenticated;
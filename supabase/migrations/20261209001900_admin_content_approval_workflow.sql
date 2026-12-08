alter table public.learning_resources add column if not exists approval_status text not null default 'draft' check(approval_status in ('draft','pending','approved','rejected'));
alter table public.learning_resources add column if not exists approval_note text;
alter table public.assignments add column if not exists approval_status text not null default 'draft' check(approval_status in ('draft','pending','approved','rejected'));
alter table public.assignments add column if not exists approval_note text;
update public.learning_resources set approval_status='approved' where is_published=true;
update public.assignments set approval_status='approved' where is_published=true;

create or replace function private.guard_teacher_content_approval()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_role public.account_role;
begin
 v_role:=(select private.current_role());
 if v_role='admin'::public.account_role then return new; end if;
 if v_role='teacher'::public.account_role then
  if tg_op='INSERT' then
   if new.is_published then new.is_published:=false;new.approval_status:='pending';new.published_at:=null;
   else new.approval_status:='draft';end if;
  else
   if new.approval_status in ('approved','rejected') then new.approval_status:='pending';end if;
   if new.is_published then new.is_published:=false;new.approval_status:='pending';new.published_at:=null;end if;
   if tg_table_name='learning_resources' then
    if old.approval_status='approved' and (new.title is distinct from old.title or new.description is distinct from old.description or new.body is distinct from old.body or new.content_url is distinct from old.content_url) then
     new.is_published:=false;new.approval_status:='pending';new.published_at:=null;
    end if;
   elsif tg_table_name='assignments' then
    if old.approval_status='approved' and (new.title is distinct from old.title or new.instructions is distinct from old.instructions) then
     new.is_published:=false;new.approval_status:='pending';new.published_at:=null;
    end if;
   end if;
  end if;
 end if;
 return new;
end;$$;
drop trigger if exists guard_learning_resource_approval on public.learning_resources;
create trigger guard_learning_resource_approval before insert or update on public.learning_resources for each row execute function private.guard_teacher_content_approval();
drop trigger if exists guard_assignment_approval on public.assignments;
create trigger guard_assignment_approval before insert or update on public.assignments for each row execute function private.guard_teacher_content_approval();

create or replace function private.admin_list_content_pending_impl()
returns table(content_type text,content_id uuid,title text,teacher_name text,grade_name text,created_at timestamptz,summary text,body text)
language plpgsql security definer set search_path='' as $$
begin
 if (select auth.uid()) is null or (select private.current_role())<>'admin'::public.account_role then raise exception 'Admin access required';end if;
 return query
 select 'lesson'::text,r.id,r.title,coalesce(p.display_name,'معلم'),coalesce(g.name,'كل الصفوف'),r.created_at,coalesce(r.description,''),r.body
 from public.learning_resources r left join public.profiles p on p.id=r.teacher_id left join public.grades g on g.id=r.grade_id where r.approval_status='pending'
 union all
 select 'assignment'::text,a.id,a.title,coalesce(p.display_name,'معلم'),coalesce(g.name,'كل الصفوف'),a.created_at,a.instructions,null::text
 from public.assignments a left join public.profiles p on p.id=a.teacher_id left join public.grades g on g.id=a.grade_id where a.approval_status='pending'
 order by 6 desc;
end;$$;
create or replace function private.admin_review_content_impl(p_content_type text,p_content_id uuid,p_approve boolean,p_note text default null)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_count integer;v_teacher uuid;v_title text;
begin
 if (select auth.uid()) is null or (select private.current_role())<>'admin'::public.account_role then raise exception 'Admin access required';end if;
 if p_content_type='lesson' then
  update public.learning_resources set approval_status=case when p_approve then 'approved' else 'rejected' end,approval_note=nullif(trim(p_note),''),is_published=p_approve,published_at=case when p_approve then now() else null end where id=p_content_id and approval_status='pending' returning teacher_id,title into v_teacher,v_title;
 elsif p_content_type='assignment' then
  update public.assignments set approval_status=case when p_approve then 'approved' else 'rejected' end,approval_note=nullif(trim(p_note),''),is_published=p_approve,published_at=case when p_approve then now() else null end where id=p_content_id and approval_status='pending' returning teacher_id,title into v_teacher,v_title;
 else raise exception 'Unsupported content type';end if;
 get diagnostics v_count=row_count;
 if v_count<>1 then raise exception 'Pending content was not found or has already been reviewed';end if;
 insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata) values((select auth.uid()),'content_reviewed',p_content_type,p_content_id,jsonb_build_object('approved',p_approve,'note',nullif(trim(p_note),'')));
 insert into public.notifications(recipient_id,actor_id,title,body,kind,href) values(v_teacher,(select auth.uid()),case when p_approve then 'تم اعتماد المحتوى' else 'تم رفض المحتوى' end,case when p_approve then 'تم اعتماد محتواك: '||v_title else 'لم تتم الموافقة على محتواك: '||v_title||coalesce(' · الملاحظة: '||nullif(trim(p_note),''),'') end,'general','/teacher/learning/');
 return true;
end;$$;
create or replace function public.admin_list_content_pending()
returns table(content_type text,content_id uuid,title text,teacher_name text,grade_name text,created_at timestamptz,summary text,body text)
language sql security invoker set search_path='' as $$ select * from private.admin_list_content_pending_impl(); $$;
create or replace function public.admin_review_content(p_content_type text,p_content_id uuid,p_approve boolean,p_note text default null)
returns boolean language sql security invoker set search_path='' as $$ select private.admin_review_content_impl(p_content_type,p_content_id,p_approve,p_note); $$;
revoke all on function private.guard_teacher_content_approval() from public,anon;
revoke all on function private.admin_list_content_pending_impl() from public,anon;
revoke all on function private.admin_review_content_impl(text,uuid,boolean,text) from public,anon;
grant execute on function private.admin_list_content_pending_impl() to authenticated;
grant execute on function private.admin_review_content_impl(text,uuid,boolean,text) to authenticated;
revoke all on function public.admin_list_content_pending() from public,anon;
revoke all on function public.admin_review_content(text,uuid,boolean,text) from public,anon;
grant execute on function public.admin_list_content_pending() to authenticated;
grant execute on function public.admin_review_content(text,uuid,boolean,text) to authenticated;

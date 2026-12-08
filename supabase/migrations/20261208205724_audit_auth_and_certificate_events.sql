create or replace function private.record_floq_audit_event()
returns trigger language plpgsql security definer set search_path=public,private as $$
declare actor uuid; entity uuid; action_name text; meta jsonb:='{}'::jsonb;
begin
 actor:=auth.uid();
 if tg_table_name='attempts' then
  entity:=coalesce(new.id,old.id);
  if tg_op='INSERT' then action_name:='attempt_started'; meta:=jsonb_build_object('exam_id',new.exam_id,'status',new.status);
  elsif old.status is distinct from new.status then action_name:='attempt_status_changed'; meta:=jsonb_build_object('exam_id',new.exam_id,'from',old.status,'to',new.status,'score',new.score);
  else return coalesce(new,old); end if;
 elsif tg_table_name='answers' then
  entity:=coalesce(new.id,old.id); action_name:=case when tg_op='INSERT' then 'answer_saved' else 'answer_updated' end;
  meta:=jsonb_build_object('attempt_id',coalesce(new.attempt_id,old.attempt_id),'question_id',coalesce(new.question_id,old.question_id));
 elsif tg_table_name='exams' then
  entity:=coalesce(new.id,old.id); action_name:=case when tg_op='INSERT' then 'exam_created' when old.status is distinct from new.status then 'exam_status_changed' else 'exam_updated' end;
  meta:=jsonb_build_object('title',coalesce(new.title,old.title),'status',coalesce(new.status,old.status)); actor:=coalesce(actor,new.teacher_id,old.teacher_id);
 elsif tg_table_name='profiles' then
  entity:=coalesce(new.id,old.id); action_name:='profile_updated'; meta:=jsonb_build_object('role',new.role,'grade_id',new.grade_id);
 elsif tg_table_name='teacher_applications' then
  entity:=coalesce(new.id,old.id); action_name:=case when tg_op='INSERT' then 'teacher_application_submitted' else 'teacher_application_reviewed' end;
  meta:=jsonb_build_object('user_id',coalesce(new.user_id,old.user_id),'status',coalesce(new.status,old.status));
 elsif tg_table_name='certificates' then
  entity:=new.id; action_name:='certificate_issued'; meta:=jsonb_build_object('attempt_id',new.attempt_id,'exam_id',new.exam_id,'certificate_code',new.certificate_code);
 else return coalesce(new,old); end if;
 insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata) values(actor,action_name,tg_table_name,entity,meta);
 return coalesce(new,old);
end $$;
drop trigger if exists floq_audit_certificates on public.certificates;
create trigger floq_audit_certificates after insert on public.certificates for each row execute function private.record_floq_audit_event();

create or replace function public.record_floq_auth_event(p_action text)
returns void language plpgsql security definer set search_path=public,private as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_action not in ('login_succeeded','logout_requested','signup_completed') then raise exception 'Unsupported audit event'; end if;
 insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata)
 values(auth.uid(),p_action,'auth',null,'{}'::jsonb);
end $$;
revoke all on function public.record_floq_auth_event(text) from public,anon;
grant execute on function public.record_floq_auth_event(text) to authenticated;

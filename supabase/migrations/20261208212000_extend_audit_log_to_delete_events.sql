-- Extend FLOQ audit coverage to deletes and lifecycle events.
create or replace function private.record_floq_audit_event()
returns trigger language plpgsql security definer set search_path=public,private as $$
declare actor uuid; row_data jsonb; old_data jsonb; entity uuid; action_name text; meta jsonb:='{}'::jsonb;
begin
 actor:=auth.uid();
 row_data:=case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
 if tg_op='UPDATE' then old_data:=to_jsonb(old); end if;
 entity:=nullif(row_data->>'id','')::uuid;
 if tg_table_name='attempts' then
  if tg_op='INSERT' then action_name:='attempt_started';
  elsif tg_op='DELETE' then action_name:='attempt_deleted';
  elsif old_data->>'status' is distinct from row_data->>'status' then action_name:='attempt_status_changed';
  else return new; end if;
  meta:=jsonb_build_object('exam_id',row_data->>'exam_id','status',row_data->>'status','score',row_data->>'score');
 elsif tg_table_name='answers' then
  action_name:=case tg_op when 'INSERT' then 'answer_saved' when 'UPDATE' then 'answer_updated' else 'answer_deleted' end;
  meta:=jsonb_build_object('attempt_id',row_data->>'attempt_id','question_id',row_data->>'question_id');
 elsif tg_table_name='exams' then
  if tg_op='INSERT' then action_name:='exam_created';
  elsif tg_op='DELETE' then action_name:='exam_deleted';
  elsif old_data->>'status' is distinct from row_data->>'status' then action_name:='exam_status_changed';
  else action_name:='exam_updated'; end if;
  actor:=coalesce(actor,nullif(row_data->>'teacher_id','')::uuid);
  meta:=jsonb_build_object('title',row_data->>'title','status',row_data->>'status','grade_id',row_data->>'grade_id');
 elsif tg_table_name='profiles' then
  action_name:=case tg_op when 'INSERT' then 'profile_created' when 'UPDATE' then 'profile_updated' else 'profile_deleted' end;
  meta:=jsonb_build_object('role',row_data->>'role','grade_id',row_data->>'grade_id');
 elsif tg_table_name='teacher_applications' then
  action_name:=case tg_op when 'INSERT' then 'teacher_application_submitted' when 'UPDATE' then 'teacher_application_reviewed' else 'teacher_application_deleted' end;
  meta:=jsonb_build_object('user_id',row_data->>'user_id','status',row_data->>'status');
 elsif tg_table_name='certificates' then
  action_name:=case tg_op when 'INSERT' then 'certificate_issued' when 'UPDATE' then 'certificate_updated' else 'certificate_deleted' end;
  meta:=jsonb_build_object('attempt_id',row_data->>'attempt_id','exam_id',row_data->>'exam_id','certificate_code',row_data->>'certificate_code');
 else
  if tg_op='DELETE' then return old; else return new; end if;
 end if;
 insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata) values(actor,action_name,tg_table_name,entity,meta);
 if tg_op='DELETE' then return old; else return new; end if;
end $$;
drop trigger if exists floq_audit_attempts on public.attempts;
create trigger floq_audit_attempts after insert or update or delete on public.attempts for each row execute function private.record_floq_audit_event();
drop trigger if exists floq_audit_answers on public.answers;
create trigger floq_audit_answers after insert or update or delete on public.answers for each row execute function private.record_floq_audit_event();
drop trigger if exists floq_audit_exams on public.exams;
create trigger floq_audit_exams after insert or update or delete on public.exams for each row execute function private.record_floq_audit_event();
drop trigger if exists floq_audit_profiles on public.profiles;
create trigger floq_audit_profiles after insert or update or delete on public.profiles for each row execute function private.record_floq_audit_event();
drop trigger if exists floq_audit_teacher_applications on public.teacher_applications;
create trigger floq_audit_teacher_applications after insert or update or delete on public.teacher_applications for each row execute function private.record_floq_audit_event();
drop trigger if exists floq_audit_certificates on public.certificates;
create trigger floq_audit_certificates after insert or update or delete on public.certificates for each row execute function private.record_floq_audit_event();

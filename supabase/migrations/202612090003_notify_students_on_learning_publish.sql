-- Automatically notify matching students when a teacher publishes learning content or an assignment.
create or replace function private.notify_students_on_learning_publish()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_kind text; v_title text; v_body text;
begin
 if not new.is_published or new.published_at is null then return new; end if;
 if tg_op='UPDATE' and old.is_published and old.published_at is not null then return new; end if;
 if tg_table_name='learning_resources' then
  v_kind:='lesson'; v_title:='درس جديد: '||new.title; v_body:='أضاف المعلم محتوى تعليميًا جديدًا إلى مركز التعلم.';
 else
  v_kind:='assignment'; v_title:='واجب جديد: '||new.title; v_body:='أضاف المعلم واجبًا جديدًا. افتح مركز التعلم للاطلاع على التعليمات وموعد التسليم.';
 end if;
 insert into public.notifications(recipient_id,actor_id,title,body,kind,href)
 select p.id,new.teacher_id,v_title,v_body,v_kind,'/student/learning/' from public.profiles p
 where p.role='student'::public.account_role and (new.grade_id is null or p.grade_id=new.grade_id);
 return new;
end;
$$;
revoke all on function private.notify_students_on_learning_publish() from public,anon,authenticated;
create trigger notify_students_on_learning_resource_publish after insert or update of is_published,published_at on public.learning_resources for each row execute function private.notify_students_on_learning_publish();
create trigger notify_students_on_assignment_publish after insert or update of is_published,published_at on public.assignments for each row execute function private.notify_students_on_learning_publish();
comment on function private.notify_students_on_learning_publish() is 'Creates private notifications for students matching the published content grade.';

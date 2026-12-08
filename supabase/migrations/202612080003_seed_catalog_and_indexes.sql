-- Supporting indexes and initial Arabic curriculum catalog.
create index if not exists answers_question_id_idx on public.answers(question_id);
create index if not exists answers_selected_option_id_idx on public.answers(selected_option_id);
create index if not exists audit_logs_actor_id_idx on public.audit_logs(actor_id);
create index if not exists classes_grade_id_idx on public.classes(grade_id);
create index if not exists classes_subject_id_idx on public.classes(subject_id);
create index if not exists exams_class_id_idx on public.exams(class_id);
create index if not exists exams_subject_id_idx on public.exams(subject_id);
create index if not exists question_banks_grade_id_idx on public.question_banks(grade_id);
create index if not exists question_banks_subject_id_idx on public.question_banks(subject_id);
create index if not exists answer_keys_correct_option_id_idx on private.answer_keys(correct_option_id);

drop policy if exists "teachers manage class members" on public.class_members;
create policy "teachers add class members" on public.class_members for insert to authenticated with check(exists(select 1 from public.classes c where c.id=class_id and c.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin()));
create policy "teachers update class members" on public.class_members for update to authenticated using(exists(select 1 from public.classes c where c.id=class_id and c.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin())) with check(exists(select 1 from public.classes c where c.id=class_id and c.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin()));
create policy "teachers remove class members" on public.class_members for delete to authenticated using(exists(select 1 from public.classes c where c.id=class_id and c.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin()));

drop policy if exists "teachers manage questions in own banks" on public.questions;
create policy "teachers create questions in own banks" on public.questions for insert to authenticated with check(exists(select 1 from public.question_banks qb where qb.id=bank_id and qb.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin()));
create policy "teachers update questions in own banks" on public.questions for update to authenticated using(exists(select 1 from public.question_banks qb where qb.id=bank_id and qb.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin())) with check(exists(select 1 from public.question_banks qb where qb.id=bank_id and qb.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin()));
create policy "teachers delete questions in own banks" on public.questions for delete to authenticated using(exists(select 1 from public.question_banks qb where qb.id=bank_id and qb.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin()));

drop policy if exists "teachers manage options in own banks" on public.question_options;
create policy "teachers create options in own banks" on public.question_options for insert to authenticated with check(exists(select 1 from public.questions q join public.question_banks qb on qb.id=q.bank_id where q.id=question_id and qb.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin()));
create policy "teachers update options in own banks" on public.question_options for update to authenticated using(exists(select 1 from public.questions q join public.question_banks qb on qb.id=q.bank_id where q.id=question_id and qb.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin())) with check(exists(select 1 from public.questions q join public.question_banks qb on qb.id=q.bank_id where q.id=question_id and qb.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin()));
create policy "teachers delete options in own banks" on public.question_options for delete to authenticated using(exists(select 1 from public.questions q join public.question_banks qb on qb.id=q.bank_id where q.id=question_id and qb.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin()));

drop policy if exists "teachers manage own exam questions" on public.exam_questions;
create policy "teachers add own exam questions" on public.exam_questions for insert to authenticated with check(exists(select 1 from public.exams e where e.id=exam_id and e.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin()));
create policy "teachers update own exam questions" on public.exam_questions for update to authenticated using(exists(select 1 from public.exams e where e.id=exam_id and e.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin())) with check(exists(select 1 from public.exams e where e.id=exam_id and e.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin()));

insert into public.education_stages(name,sort_order) values('الابتدائية',1),('الإعدادية',2),('الثانوية',3) on conflict(name) do nothing;
insert into public.grades(stage_id,name,sort_order)
select s.id,g.name,g.sort_order from public.education_stages s cross join (values
 ('الابتدائية','الصف الأول الابتدائي',1),('الابتدائية','الصف الثاني الابتدائي',2),('الابتدائية','الصف الثالث الابتدائي',3),('الابتدائية','الصف الرابع الابتدائي',4),('الابتدائية','الصف الخامس الابتدائي',5),('الابتدائية','الصف السادس الابتدائي',6),
 ('الإعدادية','الصف الأول الإعدادي',1),('الإعدادية','الصف الثاني الإعدادي',2),('الإعدادية','الصف الثالث الإعدادي',3),
 ('الثانوية','الصف الأول الثانوي',1),('الثانوية','الصف الثاني الثانوي',2),('الثانوية','الصف الثالث الثانوي',3)
) as g(stage_name,name,sort_order) where s.name=g.stage_name on conflict(stage_id,name) do nothing;
insert into public.subjects(name,sort_order) values
 ('اللغة العربية',1),('اللغة الإنجليزية',2),('الرياضيات',3),('العلوم',4),('الدراسات الاجتماعية',5),('التربية الدينية',6),('تكنولوجيا المعلومات',7)
on conflict(name) do nothing;

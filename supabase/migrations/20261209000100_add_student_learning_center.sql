-- FLOQ learning center: lessons/resources, assignments, submissions, and private notifications.
create table public.learning_resources (
 id uuid primary key default gen_random_uuid(), teacher_id uuid not null references public.profiles(id) on delete restrict,
 grade_id uuid references public.grades(id) on delete set null, subject_id uuid references public.subjects(id) on delete set null,
 title text not null check(length(trim(title)) between 2 and 180), description text,
 resource_type text not null check(resource_type in ('video','pdf','link','article')), content_url text, body text,
 is_published boolean not null default false, published_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check((resource_type='article' and coalesce(length(trim(body)),0)>0) or (resource_type<>'article' and content_url is not null))
);
create index learning_resources_student_idx on public.learning_resources(grade_id,is_published,published_at desc);
create index learning_resources_teacher_idx on public.learning_resources(teacher_id,created_at desc);
create table public.assignments (
 id uuid primary key default gen_random_uuid(), teacher_id uuid not null references public.profiles(id) on delete restrict,
 grade_id uuid references public.grades(id) on delete set null, subject_id uuid references public.subjects(id) on delete set null,
 title text not null check(length(trim(title)) between 2 and 180), instructions text not null, due_at timestamptz,
 max_points numeric(8,2) not null default 10 check(max_points>0 and max_points<=10000),
 is_published boolean not null default false, published_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index assignments_student_idx on public.assignments(grade_id,is_published,due_at);
create index assignments_teacher_idx on public.assignments(teacher_id,created_at desc);
create table public.assignment_submissions (
 id uuid primary key default gen_random_uuid(), assignment_id uuid not null references public.assignments(id) on delete cascade,
 student_id uuid not null references public.profiles(id) on delete cascade, answer_text text, file_path text,
 submitted_at timestamptz not null default now(), score numeric(8,2), feedback text,
 grading_status text not null default 'submitted' check(grading_status in ('submitted','graded','returned')),
 unique(assignment_id,student_id), check(score is null or score>=0)
);
create index assignment_submissions_student_idx on public.assignment_submissions(student_id,submitted_at desc);
create index assignment_submissions_assignment_idx on public.assignment_submissions(assignment_id,submitted_at desc);
create table public.notifications (
 id uuid primary key default gen_random_uuid(), recipient_id uuid not null references public.profiles(id) on delete cascade,
 actor_id uuid references public.profiles(id) on delete set null, title text not null check(length(trim(title)) between 1 and 180),
 body text not null check(length(trim(body)) between 1 and 2000),
 kind text not null default 'general' check(kind in ('general','lesson','assignment','exam','result','certificate')),
 href text, read_at timestamptz, created_at timestamptz not null default now()
);
create index notifications_inbox_idx on public.notifications(recipient_id,created_at desc);
create index notifications_unread_idx on public.notifications(recipient_id,read_at) where read_at is null;
create trigger learning_resources_set_updated_at before update on public.learning_resources for each row execute function public.set_updated_at();
create trigger assignments_set_updated_at before update on public.assignments for each row execute function public.set_updated_at();
alter table public.learning_resources enable row level security;
alter table public.assignments enable row level security;
alter table public.assignment_submissions enable row level security;
alter table public.notifications enable row level security;
grant select on public.learning_resources,public.assignments to authenticated;
grant insert,update,delete on public.learning_resources,public.assignments to authenticated;
grant select,insert,update on public.assignment_submissions to authenticated;
grant select,update on public.notifications to authenticated;
revoke delete on public.assignment_submissions,public.notifications from authenticated;
create policy "learning resources readable by assigned students and owners" on public.learning_resources for select to authenticated using (
 (teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin()))
 or (is_published and published_at is not null and (grade_id is null or grade_id=(select p.grade_id from public.profiles p where p.id=(select auth.uid()))) and (select private.current_role())='student'::public.account_role)
 or (select private.is_admin()));
create policy "teachers create own learning resources" on public.learning_resources for insert to authenticated with check(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin()));
create policy "teachers update own learning resources" on public.learning_resources for update to authenticated using(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin())) with check(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin()));
create policy "teachers delete own learning resources" on public.learning_resources for delete to authenticated using(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin()));
create policy "assignments readable by assigned students and owners" on public.assignments for select to authenticated using (
 (teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin()))
 or (is_published and published_at is not null and (grade_id is null or grade_id=(select p.grade_id from public.profiles p where p.id=(select auth.uid()))) and (select private.current_role())='student'::public.account_role)
 or (select private.is_admin()));
create policy "teachers create own assignments" on public.assignments for insert to authenticated with check(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin()));
create policy "teachers update own assignments" on public.assignments for update to authenticated using(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin())) with check(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin()));
create policy "teachers delete own assignments" on public.assignments for delete to authenticated using(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin()));
create policy "students read own assignment submissions and teachers read theirs" on public.assignment_submissions for select to authenticated using (
 student_id=(select auth.uid()) or exists(select 1 from public.assignments a where a.id=assignment_id and a.teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin())) or (select private.is_admin()));
create policy "students submit own assignments" on public.assignment_submissions for insert to authenticated with check (
 student_id=(select auth.uid()) and (select private.current_role())='student'::public.account_role
 and exists(select 1 from public.assignments a join public.profiles p on p.id=(select auth.uid()) where a.id=assignment_id and a.is_published and a.published_at is not null and (a.due_at is null or a.due_at>=now()) and (a.grade_id is null or a.grade_id=p.grade_id)));
create policy "students update own ungraded assignment submissions" on public.assignment_submissions for update to authenticated using(student_id=(select auth.uid()) and grading_status='submitted' and score is null) with check (
 student_id=(select auth.uid()) and grading_status='submitted' and score is null and exists(select 1 from public.assignments a where a.id=assignment_id and (a.due_at is null or a.due_at>=now())));
create policy "teachers grade submissions for own assignments" on public.assignment_submissions for update to authenticated using(
 exists(select 1 from public.assignments a where a.id=assignment_id and a.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin()))
 with check(exists(select 1 from public.assignments a where a.id=assignment_id and a.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin()));
create policy "students read own notifications" on public.notifications for select to authenticated using(recipient_id=(select auth.uid()) or (select private.is_admin()));
create policy "students mark own notifications read" on public.notifications for update to authenticated using(recipient_id=(select auth.uid())) with check(recipient_id=(select auth.uid()));
create policy "admins manage notifications" on public.notifications for all to authenticated using((select private.is_admin())) with check((select private.is_admin()));
comment on table public.learning_resources is 'Teacher-published learning content visible to matching student grades.';
comment on table public.assignments is 'Teacher-published assignments with optional deadlines.';
comment on table public.assignment_submissions is 'Private student assignment responses and teacher grading.';
comment on table public.notifications is 'Per-user private notification inbox.';

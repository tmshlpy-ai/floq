-- FLOQ initial database schema
-- Apply only to the dedicated FLOQ Supabase project.
create extension if not exists pgcrypto;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create type public.account_role as enum ('student','teacher','admin');
create type public.exam_status as enum ('draft','published','archived');
create type public.attempt_status as enum ('in_progress','submitted','graded','expired');

create table public.education_stages (id uuid primary key default gen_random_uuid(), name text not null unique, sort_order integer not null default 0, created_at timestamptz not null default now());
create table public.grades (id uuid primary key default gen_random_uuid(), stage_id uuid not null references public.education_stages(id) on delete restrict, name text not null, sort_order integer not null default 0, unique(stage_id,name), unique(id,stage_id));
create table public.subjects (id uuid primary key default gen_random_uuid(), name text not null unique, sort_order integer not null default 0);
create table public.profiles (id uuid primary key references auth.users(id) on delete cascade, role public.account_role not null default 'student', display_name text not null default '', grade_id uuid references public.grades(id) on delete set null, school_name text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.classes (id uuid primary key default gen_random_uuid(), teacher_id uuid not null references public.profiles(id) on delete restrict, grade_id uuid not null references public.grades(id) on delete restrict, subject_id uuid references public.subjects(id) on delete set null, name text not null, join_code text unique, created_at timestamptz not null default now());
create table public.class_members (class_id uuid not null references public.classes(id) on delete cascade, student_id uuid not null references public.profiles(id) on delete cascade, joined_at timestamptz not null default now(), primary key(class_id,student_id));
create table public.question_banks (id uuid primary key default gen_random_uuid(), teacher_id uuid not null references public.profiles(id) on delete restrict, subject_id uuid references public.subjects(id) on delete set null, grade_id uuid references public.grades(id) on delete set null, title text not null, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.questions (id uuid primary key default gen_random_uuid(), bank_id uuid not null references public.question_banks(id) on delete cascade, body text not null, explanation text, difficulty smallint not null default 1 check(difficulty between 1 and 3), points numeric(7,2) not null default 1 check(points>0), sort_order integer not null default 0, created_at timestamptz not null default now());
create table public.question_options (id uuid primary key default gen_random_uuid(), question_id uuid not null references public.questions(id) on delete cascade, body text not null, sort_order integer not null default 0, created_at timestamptz not null default now(), unique(question_id,sort_order));
create table private.answer_keys (question_id uuid primary key references public.questions(id) on delete cascade, correct_option_id uuid not null references public.question_options(id) on delete cascade);
create table public.exams (id uuid primary key default gen_random_uuid(), teacher_id uuid not null references public.profiles(id) on delete restrict, grade_id uuid references public.grades(id) on delete set null, subject_id uuid references public.subjects(id) on delete set null, class_id uuid references public.classes(id) on delete set null, title text not null, instructions text, duration_minutes integer check(duration_minutes is null or duration_minutes between 1 and 600), max_attempts integer not null default 1 check(max_attempts between 1 and 20), status public.exam_status not null default 'draft', published_at timestamptz, starts_at timestamptz, ends_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), check(ends_at is null or starts_at is null or ends_at>starts_at));
create table public.exam_questions (exam_id uuid not null references public.exams(id) on delete cascade, question_id uuid not null references public.questions(id) on delete restrict, points numeric(7,2) not null default 1 check(points>0), sort_order integer not null default 0, primary key(exam_id,question_id));
create table public.attempts (id uuid primary key default gen_random_uuid(), exam_id uuid not null references public.exams(id) on delete restrict, student_id uuid not null references public.profiles(id) on delete restrict, status public.attempt_status not null default 'in_progress', started_at timestamptz not null default now(), submitted_at timestamptz, score numeric(9,2), max_score numeric(9,2), unique(exam_id,student_id,id));
create table public.answers (id uuid primary key default gen_random_uuid(), attempt_id uuid not null references public.attempts(id) on delete cascade, question_id uuid not null references public.questions(id) on delete restrict, selected_option_id uuid references public.question_options(id) on delete set null, answered_at timestamptz not null default now(), unique(attempt_id,question_id));
create table public.audit_logs (id bigint generated always as identity primary key, actor_id uuid references public.profiles(id) on delete set null, action text not null, entity_type text not null, entity_id uuid, metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now());

create index profiles_grade_id_idx on public.profiles(grade_id);
create index classes_teacher_id_idx on public.classes(teacher_id);
create index class_members_student_id_idx on public.class_members(student_id);
create index question_banks_teacher_id_idx on public.question_banks(teacher_id);
create index questions_bank_id_idx on public.questions(bank_id);
create index question_options_question_id_idx on public.question_options(question_id);
create index exams_teacher_id_idx on public.exams(teacher_id);
create index exams_grade_status_idx on public.exams(grade_id,status,published_at);
create index exam_questions_question_id_idx on public.exam_questions(question_id);
create index attempts_student_id_idx on public.attempts(student_id);
create index attempts_exam_id_idx on public.attempts(exam_id);
create index answers_attempt_id_idx on public.answers(attempt_id);

create function private.current_role() returns public.account_role language sql stable security definer set search_path='' as $$ select p.role from public.profiles p where p.id=(select auth.uid()) $$;
create function private.is_teacher_or_admin() returns boolean language sql stable security definer set search_path='' as $$ select coalesce(private.current_role() in ('teacher'::public.account_role,'admin'::public.account_role),false) $$;
create function private.is_admin() returns boolean language sql stable security definer set search_path='' as $$ select coalesce(private.current_role()='admin'::public.account_role,false) $$;
revoke all on function private.current_role() from public,anon;
revoke all on function private.is_teacher_or_admin() from public,anon;
revoke all on function private.is_admin() from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.current_role() to authenticated;
grant execute on function private.is_teacher_or_admin() to authenticated;
grant execute on function private.is_admin() to authenticated;

create function private.handle_new_user() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,display_name,role)
 values(new.id,coalesce(new.raw_user_meta_data->>'display_name',''),'student'::public.account_role)
 on conflict(id) do nothing;
 return new;
end; $$;
revoke all on function private.handle_new_user() from public,anon,authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.handle_new_user();

create function public.set_updated_at() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now(); return new; end; $$;
create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger question_banks_set_updated_at before update on public.question_banks for each row execute function public.set_updated_at();
create trigger exams_set_updated_at before update on public.exams for each row execute function public.set_updated_at();

alter table public.education_stages enable row level security;
alter table public.grades enable row level security;
alter table public.subjects enable row level security;
alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.question_banks enable row level security;
alter table public.questions enable row level security;
alter table public.question_options enable row level security;
alter table public.exams enable row level security;
alter table public.exam_questions enable row level security;
alter table public.attempts enable row level security;
alter table public.answers enable row level security;
alter table public.audit_logs enable row level security;
alter table private.answer_keys enable row level security;

grant select on public.education_stages,public.grades,public.subjects to anon,authenticated;
grant select,update on public.profiles to authenticated;
revoke update on public.profiles from authenticated;
grant update(display_name,grade_id,school_name) on public.profiles to authenticated;
grant select on public.classes,public.class_members to authenticated;
grant select,insert,update,delete on public.question_banks,public.questions,public.question_options,public.exams,public.exam_questions,public.class_members,public.classes to authenticated;
grant select,insert on public.attempts to authenticated;
grant select,insert,update on public.answers to authenticated;
grant select on public.audit_logs to authenticated;

create policy "catalog stages readable" on public.education_stages for select to anon,authenticated using(true);
create policy "catalog grades readable" on public.grades for select to anon,authenticated using(true);
create policy "catalog subjects readable" on public.subjects for select to anon,authenticated using(true);
create policy "profile owner reads own" on public.profiles for select to authenticated using(id=(select auth.uid()) or (select private.is_admin()));
create policy "profile owner updates safe fields" on public.profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy "classes visible to owner or members" on public.classes for select to authenticated using(teacher_id=(select auth.uid()) or exists(select 1 from public.class_members cm where cm.class_id=id and cm.student_id=(select auth.uid())) or (select private.is_admin()));
create policy "teachers create own classes" on public.classes for insert to authenticated with check(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin()));
create policy "teachers update own classes" on public.classes for update to authenticated using(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin())) with check(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin()));
create policy "teachers delete own classes" on public.classes for delete to authenticated using(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin()));
create policy "class members visible to self or class teacher" on public.class_members for select to authenticated using(student_id=(select auth.uid()) or exists(select 1 from public.classes c where c.id=class_id and c.teacher_id=(select auth.uid())) or (select private.is_admin()));
create policy "teachers manage own question banks" on public.question_banks for all to authenticated using(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin())) with check(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin()));
create policy "questions visible to bank owner or published exam students" on public.questions for select to authenticated using(exists(select 1 from public.question_banks qb where qb.id=bank_id and qb.teacher_id=(select auth.uid())) or exists(select 1 from public.exam_questions eq join public.exams e on e.id=eq.exam_id where eq.question_id=questions.id and e.status='published' and e.published_at is not null) or (select private.is_admin()));
create policy "teachers manage questions in own banks" on public.questions for all to authenticated using(exists(select 1 from public.question_banks qb where qb.id=bank_id and qb.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin())) with check(exists(select 1 from public.question_banks qb where qb.id=bank_id and qb.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin()));
create policy "options visible for readable questions" on public.question_options for select to authenticated using(exists(select 1 from public.questions q where q.id=question_id));
create policy "teachers manage options in own banks" on public.question_options for all to authenticated using(exists(select 1 from public.questions q join public.question_banks qb on qb.id=q.bank_id where q.id=question_id and qb.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin())) with check(exists(select 1 from public.questions q join public.question_banks qb on qb.id=q.bank_id where q.id=question_id and qb.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin()));
create policy "published exams readable by students" on public.exams for select to authenticated using((teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin())) or (status='published' and published_at is not null and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>now()) and (grade_id is null or grade_id=(select p.grade_id from public.profiles p where p.id=(select auth.uid()))) and (select private.current_role())='student'::public.account_role) or (select private.is_admin()));
create policy "teachers create own exams" on public.exams for insert to authenticated with check(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin()));
create policy "teachers update own exams" on public.exams for update to authenticated using(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin())) with check(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin()));
create policy "teachers delete own exams" on public.exams for delete to authenticated using(teacher_id=(select auth.uid()) and (select private.is_teacher_or_admin()));
create policy "exam questions readable when exam readable" on public.exam_questions for select to authenticated using(exists(select 1 from public.exams e where e.id=exam_id));
create policy "teachers manage own exam questions" on public.exam_questions for all to authenticated using(exists(select 1 from public.exams e where e.id=exam_id and e.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin())) with check(exists(select 1 from public.exams e where e.id=exam_id and e.teacher_id=(select auth.uid())) and (select private.is_teacher_or_admin()));
create policy "students read own attempts and teachers read exam attempts" on public.attempts for select to authenticated using(student_id=(select auth.uid()) or exists(select 1 from public.exams e where e.id=exam_id and e.teacher_id=(select auth.uid())) or (select private.is_admin()));
create policy "students start attempts on published exams" on public.attempts for insert to authenticated with check(student_id=(select auth.uid()) and (select private.current_role())='student'::public.account_role and exists(select 1 from public.exams e join public.profiles p on p.id=(select auth.uid()) where e.id=exam_id and e.status='published' and e.published_at is not null and (e.starts_at is null or e.starts_at<=now()) and (e.ends_at is null or e.ends_at>now()) and (e.grade_id is null or e.grade_id=p.grade_id)));
create policy "students read answers in own active attempts; teachers read own exam answers" on public.answers for select to authenticated using(exists(select 1 from public.attempts a where a.id=attempt_id and a.student_id=(select auth.uid())) or exists(select 1 from public.attempts a join public.exams e on e.id=a.exam_id where a.id=attempt_id and e.teacher_id=(select auth.uid())) or (select private.is_admin()));
create policy "students insert answers in own active attempts" on public.answers for insert to authenticated with check(exists(select 1 from public.attempts a where a.id=attempt_id and a.student_id=(select auth.uid()) and a.status='in_progress' and a.submitted_at is null) and exists(select 1 from public.exam_questions eq where eq.question_id=question_id and eq.exam_id=(select a.exam_id from public.attempts a where a.id=attempt_id)));
create policy "students update answers in own active attempts" on public.answers for update to authenticated using(exists(select 1 from public.attempts a where a.id=attempt_id and a.student_id=(select auth.uid()) and a.status='in_progress' and a.submitted_at is null)) with check(exists(select 1 from public.attempts a where a.id=attempt_id and a.student_id=(select auth.uid()) and a.status='in_progress' and a.submitted_at is null));
create policy "audit logs visible to admins" on public.audit_logs for select to authenticated using((select private.is_admin()));

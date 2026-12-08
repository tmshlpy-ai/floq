-- FLOQ database schema. Run only in a NEW, dedicated FLOQ Supabase project.
-- Never target or modify any other product's database.
create extension if not exists pgcrypto;
create type public.user_role as enum ('student', 'teacher', 'admin');
create type public.question_type as enum ('single_choice', 'true_false', 'short_answer', 'essay');
create type public.attempt_status as enum ('in_progress', 'submitted', 'graded');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role public.user_role not null default 'student',
  grade_id uuid,
  created_at timestamptz not null default now()
);
create table public.education_stages (id uuid primary key default gen_random_uuid(), name text not null unique, sort_order int not null default 0);
create table public.grades (id uuid primary key default gen_random_uuid(), stage_id uuid not null references public.education_stages(id) on delete cascade, name text not null, sort_order int not null default 0, unique(stage_id,name));
create table public.subjects (id uuid primary key default gen_random_uuid(), grade_id uuid not null references public.grades(id) on delete cascade, name text not null, unique(grade_id,name));
alter table public.profiles add constraint profiles_grade_fk foreign key (grade_id) references public.grades(id) on delete set null;

-- New accounts are students by default. Teacher/admin roles must be assigned by trusted admin tooling.
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = ''
as $$ begin
  insert into public.profiles(id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name',''), 'student')
  on conflict (id) do nothing;
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

create table public.classes (id uuid primary key default gen_random_uuid(), teacher_id uuid not null references public.profiles(id) on delete cascade, grade_id uuid not null references public.grades(id), subject_id uuid references public.subjects(id) on delete set null, title text not null, join_code text not null unique default upper(substr(encode(gen_random_bytes(6),'hex'),1,8)), created_at timestamptz not null default now());
create table public.class_members (class_id uuid not null references public.classes(id) on delete cascade, student_id uuid not null references public.profiles(id) on delete cascade, joined_at timestamptz not null default now(), primary key(class_id,student_id));
create table public.question_banks (id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade, subject_id uuid references public.subjects(id) on delete set null, title text not null, created_at timestamptz not null default now());
create table public.questions (id uuid primary key default gen_random_uuid(), bank_id uuid not null references public.question_banks(id) on delete cascade, question_type public.question_type not null default 'single_choice', body text not null, difficulty text not null default 'medium' check(difficulty in ('easy','medium','hard')), points numeric(7,2) not null default 1 check(points>=0), explanation text, created_at timestamptz not null default now());
create table public.question_options (id uuid primary key default gen_random_uuid(), question_id uuid not null references public.questions(id) on delete cascade, body text not null, sort_order int not null default 0);
-- Keep answer keys in a separate table so students cannot read them through the Data API.
create table public.question_answer_keys (question_id uuid primary key references public.questions(id) on delete cascade, correct_option_id uuid references public.question_options(id) on delete set null, accepted_text jsonb not null default '[]'::jsonb);
create table public.exams (id uuid primary key default gen_random_uuid(), class_id uuid not null references public.classes(id) on delete cascade, creator_id uuid not null references public.profiles(id), title text not null, duration_minutes int not null check(duration_minutes between 1 and 600), opens_at timestamptz, closes_at timestamptz, max_attempts int not null default 1 check(max_attempts>0), published boolean not null default false, created_at timestamptz not null default now());
create table public.exam_questions (exam_id uuid not null references public.exams(id) on delete cascade, question_id uuid not null references public.questions(id) on delete cascade, points numeric(7,2) not null default 1, sort_order int not null default 0, primary key(exam_id,question_id));
create table public.attempts (id uuid primary key default gen_random_uuid(), exam_id uuid not null references public.exams(id) on delete cascade, student_id uuid not null references public.profiles(id) on delete cascade, started_at timestamptz not null default now(), submitted_at timestamptz, status public.attempt_status not null default 'in_progress', score numeric(8,2));
create table public.answers (id uuid primary key default gen_random_uuid(), attempt_id uuid not null references public.attempts(id) on delete cascade, question_id uuid not null references public.questions(id) on delete cascade, answer_json jsonb not null default 'null'::jsonb, awarded_points numeric(7,2), feedback text, updated_at timestamptz not null default now(), unique(attempt_id,question_id));
create table public.audit_logs (id bigint generated always as identity primary key, actor_id uuid references public.profiles(id) on delete set null, action text not null, target_type text, target_id uuid, created_at timestamptz not null default now());

do $$ declare t text; begin
  foreach t in array array['profiles','education_stages','grades','subjects','classes','class_members','question_banks','questions','question_options','question_answer_keys','exams','exam_questions','attempts','answers','audit_logs'] loop
    execute format('alter table public.%I enable row level security',t);
  end loop;
end $$;

-- Curriculum is public and read-only.
create policy "curriculum is readable" on public.education_stages for select to anon, authenticated using(true);
create policy "grades are readable" on public.grades for select to anon, authenticated using(true);
create policy "subjects are readable" on public.subjects for select to anon, authenticated using(true);
create policy "profile owner reads profile" on public.profiles for select to authenticated using(id=(select auth.uid()));
create policy "profile owner updates own profile" on public.profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
-- Prevent self-promotion: authenticated users can edit only these profile columns.
revoke update on public.profiles from authenticated;
grant update(full_name,grade_id) on public.profiles to authenticated;

create policy "teacher manages own classes" on public.classes for all to authenticated using(teacher_id=(select auth.uid())) with check(teacher_id=(select auth.uid()));
create policy "members view their classes" on public.classes for select to authenticated using(exists(select 1 from public.class_members m where m.class_id=id and m.student_id=(select auth.uid())));
create policy "student reads own memberships" on public.class_members for select to authenticated using(student_id=(select auth.uid()));
create policy "teacher reads own class members" on public.class_members for select to authenticated using(exists(select 1 from public.classes c where c.id=class_id and c.teacher_id=(select auth.uid())));
create policy "teacher manages own banks" on public.question_banks for all to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create policy "teacher manages bank questions" on public.questions for all to authenticated using(exists(select 1 from public.question_banks b where b.id=bank_id and b.owner_id=(select auth.uid()))) with check(exists(select 1 from public.question_banks b where b.id=bank_id and b.owner_id=(select auth.uid())));
create policy "students read questions in published exams" on public.questions for select to authenticated using(exists(select 1 from public.exam_questions eq join public.exams e on e.id=eq.exam_id join public.class_members m on m.class_id=e.class_id where eq.question_id=id and e.published and m.student_id=(select auth.uid())));
create policy "teacher manages options" on public.question_options for all to authenticated using(exists(select 1 from public.questions q join public.question_banks b on b.id=q.bank_id where q.id=question_id and b.owner_id=(select auth.uid()))) with check(exists(select 1 from public.questions q join public.question_banks b on b.id=q.bank_id where q.id=question_id and b.owner_id=(select auth.uid())));
create policy "students read options in published exams" on public.question_options for select to authenticated using(exists(select 1 from public.exam_questions eq join public.exams e on e.id=eq.exam_id join public.class_members m on m.class_id=e.class_id where eq.question_id=question_id and e.published and m.student_id=(select auth.uid())));
create policy "teacher manages answer keys" on public.question_answer_keys for all to authenticated using(exists(select 1 from public.questions q join public.question_banks b on b.id=q.bank_id where q.id=question_id and b.owner_id=(select auth.uid()))) with check(exists(select 1 from public.questions q join public.question_banks b on b.id=q.bank_id where q.id=question_id and b.owner_id=(select auth.uid())));
create policy "students see published class exams" on public.exams for select to authenticated using(published and exists(select 1 from public.class_members m where m.class_id=class_id and m.student_id=(select auth.uid())));
create policy "teachers manage exams they create" on public.exams for all to authenticated using(creator_id=(select auth.uid())) with check(creator_id=(select auth.uid()));
create policy "students read published exam questions" on public.exam_questions for select to authenticated using(exists(select 1 from public.exams e join public.class_members m on m.class_id=e.class_id where e.id=exam_id and e.published and m.student_id=(select auth.uid())));
create policy "teachers manage exam question links" on public.exam_questions for all to authenticated using(exists(select 1 from public.exams e where e.id=exam_id and e.creator_id=(select auth.uid()))) with check(exists(select 1 from public.exams e where e.id=exam_id and e.creator_id=(select auth.uid())));
create policy "students manage own attempts" on public.attempts for all to authenticated using(student_id=(select auth.uid())) with check(student_id=(select auth.uid()));
create policy "teachers view attempts for own exams" on public.attempts for select to authenticated using(exists(select 1 from public.exams e where e.id=exam_id and e.creator_id=(select auth.uid())));
create policy "students manage own answers" on public.answers for all to authenticated using(exists(select 1 from public.attempts a where a.id=attempt_id and a.student_id=(select auth.uid()))) with check(exists(select 1 from public.attempts a where a.id=attempt_id and a.student_id=(select auth.uid())));
create policy "teachers review answers for own exams" on public.answers for select to authenticated using(exists(select 1 from public.attempts a join public.exams e on e.id=a.exam_id where a.id=attempt_id and e.creator_id=(select auth.uid())));
create policy "actor reads own audit entries" on public.audit_logs for select to authenticated using(actor_id=(select auth.uid()));

insert into public.education_stages(name,sort_order) values ('المرحلة الابتدائية',1),('المرحلة الإعدادية',2),('المرحلة الثانوية',3) on conflict(name) do nothing;

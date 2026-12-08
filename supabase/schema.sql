-- FLOQ database schema. Run only in a NEW, dedicated FLOQ Supabase project.
-- This file intentionally does not target or modify any other product's database.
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

create table public.education_stages (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order int not null default 0
);
create table public.grades (
  id uuid primary key default gen_random_uuid(),
  stage_id uuid not null references public.education_stages(id) on delete cascade,
  name text not null,
  sort_order int not null default 0,
  unique(stage_id, name)
);
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  grade_id uuid not null references public.grades(id) on delete cascade,
  name text not null,
  unique(grade_id, name)
);
alter table public.profiles add constraint profiles_grade_fk foreign key (grade_id) references public.grades(id) on delete set null;

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  grade_id uuid not null references public.grades(id),
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null,
  join_code text not null unique default upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 8)),
  created_at timestamptz not null default now()
);
create table public.class_members (
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key(class_id, student_id)
);
create table public.question_banks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null,
  created_at timestamptz not null default now()
);
create table public.questions (
  id uuid primary key default gen_random_uuid(),
  bank_id uuid not null references public.question_banks(id) on delete cascade,
  question_type public.question_type not null default 'single_choice',
  body text not null,
  difficulty text not null default 'medium' check (difficulty in ('easy','medium','hard')),
  points numeric(7,2) not null default 1 check (points >= 0),
  explanation text,
  created_at timestamptz not null default now()
);
create table public.question_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  body text not null,
  sort_order int not null default 0
);
-- Answer keys are separate so students cannot read correct answers through the public Data API.
create table public.question_answer_keys (
  question_id uuid primary key references public.questions(id) on delete cascade,
  correct_option_id uuid references public.question_options(id) on delete set null,
  accepted_text jsonb not null default '[]'::jsonb
);
create table public.exams (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  creator_id uuid not null references public.profiles(id),
  title text not null,
  duration_minutes int not null check (duration_minutes between 1 and 600),
  opens_at timestamptz,
  closes_at timestamptz,
  max_attempts int not null default 1 check (max_attempts > 0),
  published boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.exam_questions (
  exam_id uuid not null references public.exams(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  points numeric(7,2) not null default 1,
  sort_order int not null default 0,
  primary key(exam_id, question_id)
);
create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  status public.attempt_status not null default 'in_progress',
  score numeric(8,2),
  unique(exam_id, student_id, id)
);
create table public.answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  answer_json jsonb not null default 'null'::jsonb,
  awarded_points numeric(7,2),
  feedback text,
  updated_at timestamptz not null default now(),
  unique(attempt_id, question_id)
);
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_type text,
  target_id uuid,
  created_at timestamptz not null default now()
);

-- Enable RLS on every exposed table.
alter table public.profiles enable row level security;
alter table public.education_stages enable row level security;
alter table public.grades enable row level security;
alter table public.subjects enable row level security;
alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.question_banks enable row level security;
alter table public.questions enable row level security;
alter table public.question_options enable row level security;
alter table public.question_answer_keys enable row level security;
alter table public.exams enable row level security;
alter table public.exam_questions enable row level security;
alter table public.attempts enable row level security;
alter table public.answers enable row level security;
alter table public.audit_logs enable row level security;

-- Public curriculum catalogue is read-only; writes require trusted admin tooling.
create policy "curriculum is readable" on public.education_stages for select to anon, authenticated using (true);
create policy "grades are readable" on public.grades for select to anon, authenticated using (true);
create policy "subjects are readable" on public.subjects for select to anon, authenticated using (true);

create policy "profile owner can read profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profile owner can update basic profile" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "teacher manages own classes" on public.classes for all to authenticated
using (teacher_id = (select auth.uid())) with check (teacher_id = (select auth.uid()));
create policy "members can view their classes" on public.classes for select to authenticated
using (exists (select 1 from public.class_members m where m.class_id = id and m.student_id = (select auth.uid())));
create policy "student can view own memberships" on public.class_members for select to authenticated
using (student_id = (select auth.uid()));
create policy "teacher can view own class members" on public.class_members for select to authenticated
using (exists (select 1 from public.classes c where c.id = class_id and c.teacher_id = (select auth.uid())));

create policy "teacher manages own banks" on public.question_banks for all to authenticated
using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "teacher manages bank questions" on public.questions for all to authenticated
using (exists (select 1 from public.question_banks b where b.id = bank_id and b.owner_id = (select auth.uid())))
with check (exists (select 1 from public.question_banks b where b.id = bank_id and b.owner_id = (select auth.uid())));
create policy "teacher manages question options" on public.question_options for all to authenticated
using (exists (select 1 from public.questions q join public.question_banks b on b.id=q.bank_id where q.id=question_id and b.owner_id=(select auth.uid())))
with check (exists (select 1 from public.questions q join public.question_banks b on b.id=q.bank_id where q.id=question_id and b.owner_id=(select auth.uid())));
create policy "teacher can access answer keys" on public.question_answer_keys for all to authenticated
using (exists (select 1 from public.questions q join public.question_banks b on b.id=q.bank_id where q.id=question_id and b.owner_id=(select auth.uid())))
with check (exists (select 1 from public.questions q join public.question_banks b on b.id=q.bank_id where q.id=question_id and b.owner_id=(select auth.uid())));

create policy "students see published class exams" on public.exams for select to authenticated
using (published and exists (select 1 from public.class_members m where m.class_id=class_id and m.student_id=(select auth.uid())));
create policy "teachers manage exams they create" on public.exams for all to authenticated
using (creator_id=(select auth.uid())) with check (creator_id=(select auth.uid()));
create policy "exam questions visible to enrolled students" on public.exam_questions for select to authenticated
using (exists (select 1 from public.exams e join public.class_members m on m.class_id=e.class_id where e.id=exam_id and e.published and m.student_id=(select auth.uid())));
create policy "teachers manage exam question links" on public.exam_questions for all to authenticated
using (exists (select 1 from public.exams e where e.id=exam_id and e.creator_id=(select auth.uid())))
with check (exists (select 1 from public.exams e where e.id=exam_id and e.creator_id=(select auth.uid())));

create policy "students manage own attempts" on public.attempts for all to authenticated
using (student_id=(select auth.uid())) with check (student_id=(select auth.uid()));
create policy "teachers view attempts for own exams" on public.attempts for select to authenticated
using (exists (select 1 from public.exams e where e.id=exam_id and e.creator_id=(select auth.uid())));
create policy "students manage own answers" on public.answers for all to authenticated
using (exists (select 1 from public.attempts a where a.id=attempt_id and a.student_id=(select auth.uid())))
with check (exists (select 1 from public.attempts a where a.id=attempt_id and a.student_id=(select auth.uid())));
create policy "teachers review answers for own exams" on public.answers for select to authenticated
using (exists (select 1 from public.attempts a join public.exams e on e.id=a.exam_id where a.id=attempt_id and e.creator_id=(select auth.uid())));
create policy "actor can read own audit entries" on public.audit_logs for select to authenticated
using (actor_id=(select auth.uid()));

-- Seed the three school stages requested for FLOQ.
insert into public.education_stages(name, sort_order) values
('المرحلة الابتدائية',1),('المرحلة الإعدادية',2),('المرحلة الثانوية',3)
on conflict (name) do nothing;

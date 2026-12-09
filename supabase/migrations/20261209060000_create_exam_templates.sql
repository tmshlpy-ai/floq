create table if not exists public.exam_templates (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  question_bank_id uuid not null references public.question_banks(id) on delete cascade,
  question_ids uuid[] not null default '{}'::uuid[],
  grade_id uuid references public.grades(id) on delete set null,
  subject_id uuid references public.subjects(id) on delete set null,
  duration_minutes integer not null default 20 check (duration_minutes between 1 and 600),
  created_at timestamptz not null default now()
);
create index if not exists exam_templates_teacher_created_idx on public.exam_templates (teacher_id, created_at desc);
alter table public.exam_templates enable row level security;
drop policy if exists "teachers manage own exam templates" on public.exam_templates;
create policy "teachers manage own exam templates" on public.exam_templates for all to authenticated
using (teacher_id = (select auth.uid()) or (select private.is_admin()))
with check (teacher_id = (select auth.uid()) or (select private.is_admin()));
grant select, insert, update, delete on public.exam_templates to authenticated;

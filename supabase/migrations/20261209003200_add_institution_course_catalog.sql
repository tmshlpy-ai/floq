create table if not exists public.institution_courses (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities_directory(id) on delete cascade,
  faculty_id uuid references public.institution_faculties(id) on delete set null,
  academic_year smallint not null default 1 check (academic_year between 1 and 8),
  semester smallint check (semester between 1 and 3),
  course_name text not null,
  course_code text,
  course_type text not null default 'theoretical' check (course_type in ('theoretical','practical','mixed')),
  source_url text,
  source_title text,
  source_status text not null default 'official_catalog' check (source_status in ('official_catalog','official_material','faculty_confirmed','needs_review')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (university_id, faculty_id, academic_year, semester, course_name)
);
create index if not exists institution_courses_scope_idx
  on public.institution_courses(university_id, faculty_id, academic_year, active);
alter table public.institution_courses enable row level security;

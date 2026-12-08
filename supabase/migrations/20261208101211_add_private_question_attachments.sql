-- Private question attachments: images and PDFs only, capped at 5 MB each.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'question-attachments',
  'question-attachments',
  false,
  5242880,
  array['image/jpeg','image/png','image/webp','application/pdf']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create table public.question_attachments (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  object_path text not null unique,
  file_name text not null,
  mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp','application/pdf')),
  file_size bigint not null check (file_size > 0 and file_size <= 5242880),
  created_at timestamptz not null default now()
);

create index question_attachments_question_id_idx
  on public.question_attachments(question_id);

alter table public.question_attachments enable row level security;

create policy "Question attachments visible with readable questions"
on public.question_attachments
for select
to authenticated
using (
  exists (
    select 1
    from public.questions q
    where q.id = question_attachments.question_id
  )
);

create policy "Teachers add attachments to own questions"
on public.question_attachments
for insert
to authenticated
with check (
  exists (
    select 1
    from public.questions q
    join public.question_banks qb on qb.id = q.bank_id
    where q.id = question_attachments.question_id
      and qb.teacher_id = (select auth.uid())
  )
  and (select private.is_teacher_or_admin())
);

create policy "Teachers remove attachments from own questions"
on public.question_attachments
for delete
to authenticated
using (
  exists (
    select 1
    from public.questions q
    join public.question_banks qb on qb.id = q.bank_id
    where q.id = question_attachments.question_id
      and qb.teacher_id = (select auth.uid())
  )
  and (select private.is_teacher_or_admin())
);

create policy "Teachers upload files to their question folders"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'question-attachments'
  and exists (
    select 1
    from public.questions q
    join public.question_banks qb on qb.id = q.bank_id
    where q.id::text = split_part(storage.objects.name, '/', 1)
      and qb.teacher_id = (select auth.uid())
  )
  and (select private.is_teacher_or_admin())
);

create policy "Users read attachments for readable questions"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'question-attachments'
  and exists (
    select 1
    from public.question_attachments qa
    where qa.object_path = storage.objects.name
  )
);

create policy "Teachers delete files from their question folders"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'question-attachments'
  and exists (
    select 1
    from public.question_attachments qa
    join public.questions q on q.id = qa.question_id
    join public.question_banks qb on qb.id = q.bank_id
    where qa.object_path = storage.objects.name
      and qb.teacher_id = (select auth.uid())
  )
  and (select private.is_teacher_or_admin())
);

alter table public.teacher_content_submissions
 add constraint teacher_content_resource_url_https check(resource_url is null or resource_url ~ '^https://');
grant select on public.teacher_content_submissions to anon,authenticated;
create policy "approved teacher content public" on public.teacher_content_submissions for select to anon using(status='approved');
create policy "approved teacher content visible to users" on public.teacher_content_submissions for select to authenticated using(status='approved');
grant select on public.video_resources to anon;
create policy "published video resources public" on public.video_resources for select to anon using(status='published');

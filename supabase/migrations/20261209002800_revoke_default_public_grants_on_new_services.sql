-- Remove inherited default table grants; RLS is defense-in-depth, not a substitute for least privilege.
revoke all on public.teacher_profiles from public,anon;
grant select on public.teacher_profiles to anon;
grant select,insert,update,delete on public.teacher_profiles to authenticated;
revoke all on public.teacher_content_submissions,public.student_portfolio_items,public.practical_rubrics,public.practical_assessments,public.video_resources,public.exam_schedule,public.issue_reports,public.platform_feedback from public,anon;
grant select,insert on public.teacher_content_submissions to authenticated;
grant update(status,reviewer_note,reviewed_by,reviewed_at) on public.teacher_content_submissions to authenticated;
grant select,insert,update,delete on public.student_portfolio_items,public.practical_rubrics,public.practical_assessments,public.video_resources,public.exam_schedule to authenticated;
grant select,insert,update on public.issue_reports to authenticated;
grant select,insert on public.platform_feedback to authenticated;
revoke all on public.universities_directory from public,anon;
grant select on public.universities_directory to anon,authenticated;
grant insert,update,delete on public.universities_directory to authenticated;

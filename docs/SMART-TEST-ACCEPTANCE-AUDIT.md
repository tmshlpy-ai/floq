# SMART TEST — Engineering Acceptance Checkpoint
Updated: 2026-12-10

## Scope and preservation
- Work applies only to the existing SMART TEST project.
- Supabase project: `pgaxtparyylxouvieyci`.
- GitHub repository: `tmshlpy-ai/floq`.
- Working branch: `smart-test-final-polish-2026-12-10`.
- Existing production data must be preserved. No reset, destructive migration, paid service, or paid plan change is authorized.

## Verified database snapshot
- Profiles: 293 rows.
- Exams: 23 rows.
- Questions: 733 rows.
- Exam attempts: 217 rows.
- Existing tables include `exam_attempts`, `attempt_answers`, `question_keys`, `question_options`, `question_banks`, `exam_results`, `course_enrollments`, `lesson_attachments`, and `class_attendance`.
- RLS is enabled on the inspected public tables.
- Supabase project issue scan (critical severity): no findings returned; security, performance, and health checks reported complete. This is not a substitute for role-based runtime tests.

## Changes verified in source control
- Commit `62ab9f4587b9bfe9b23ea60af8d7dd9f4786a1ac`: removed an unsupported `data` property from the student Google OAuth options object. Google OAuth itself is not yet verified end-to-end.
- Existing academic operations pages are present for admin and teacher portals.
- Existing database uniqueness constraint supports attendance upsert on (class_id, student_id, attendance_date).

## Important compatibility findings
- The database schema uses `exam_attempts`, `attempt_answers`, `question_keys`, and `question_options`; code must not assume similarly named legacy tables such as `attempts` or `exam_questions` exist.
- Existing profile fields include `full_name`, `role`, `grade`, `governorate`, `city`, `school_name`, `university_name`, `faculty_name`, `academic_year`, and `study_department`. Do not assume `display_name`, `gender`, `education_track`, or `grade_id` columns exist.
- Question data is represented through `questions.body`, `questions.question_data`, `questions.position`, `question_options.option_text/position`, and `question_keys`.
- The current Next.js configuration uses `output: "export"`; production behavior is a static export with browser Supabase access and RLS, not a Next.js server runtime. Any server-only enforcement must be implemented in trusted database functions or another approved backend, not assumed to exist in Next.js route handlers.
- Current package metadata has lint/test/build scripts, but no `package-lock.json` was found on the working branch; reproducible CI/build verification remains outstanding.

## Deployment status
- Latest known Vercel Preview before the OAuth fix: READY at `https://smart-test-platform-7x4skidyv-anasiii.vercel.app`, built from commit `7c5b0ba49810398be19970ed98320034e1cb7c10`.
- A new Preview for commit `62ab9f4...` was blocked by Vercel free-tier limit `api-deployments-free-per-day` (over 100 deployments; HTTP 402; retry after 86400 seconds).
- Do not upgrade or pay. The older Preview does not contain the latest OAuth fix and is not evidence that the current branch is deployed.

## Acceptance checklist
- [x] Inspect live database tables and key columns.
- [x] Confirm existing student/exam/question/attempt data remains present.
- [x] Inspect RLS policies for key examination and academic-operation tables.
- [x] Correct unsupported Google OAuth option in source.
- [ ] Full code-to-schema compatibility audit across student, teacher, admin, and parent portals.
- [ ] Resolve compatibility gaps with additive, non-destructive changes only.
- [ ] Verify registration/login and all four role boundaries using real test accounts.
- [ ] Verify exam creation, publishing, attempt persistence/recovery, submission, grading, and result publication.
- [ ] Add/run unit, integration, and browser E2E regression tests.
- [ ] Responsive and accessibility checks at desktop/tablet/mobile sizes.
- [ ] Verify public and protected routes on a deployment built from the current commit.
- [ ] Revisit Vercel Preview after free deployment quota resets; no paid upgrade.

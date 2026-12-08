# FLOQ Supabase setup

- Dedicated project: `FLOQ`
- Project ref: `oeurmdrvohdnhmsemgll`
- Region: `eu-central-1`
- Project quote at creation: `$0/month`
- API URL: `https://oeurmdrvohdnhmsemgll.supabase.co`

The browser app uses the publishable key in `lib/supabase.ts`. Publishable keys are intended for browser use; never put a service-role or secret key in frontend code.

## Database migrations

The source SQL files are maintained in `supabase/migrations/`. Key migrations include:

1. `202612080001_initial_floq_schema.sql`
2. `202612080002_harden_exam_attempt_permissions.sql`
3. `202612080003_seed_catalog_and_indexes.sql`
4. `202612080004_add_exam_submission_and_class_join.sql`
5. `202612080005_restrict_exam_visibility_to_assigned_students.sql`
6. `202612080006_allow_teachers_to_view_their_students_profiles.sql`
7. `20261208095348_enforce_exam_deadline_and_answer_integrity.sql`
8. `20261208095528_enable_attempt_resume_and_answer_policy_hardening.sql`
9. `20261208095822_allow_owners_to_see_expired_attempt_metadata.sql`
10. `20261208100411_restrict_exam_question_links_to_bank_owner.sql`
11. `20261208100547_lock_exam_question_edits_after_attempts.sql`
12. `20261208101211_add_private_question_attachments.sql`
13. `20261208101634_add_admin_user_management_rpcs.sql`
14. `20261208101858_protect_teacher_owned_content_on_demotion.sql`
15. `20261208103617_combine_profile_read_policies.sql`
16. `20261208104359_add_teacher_exam_question_analytics.sql`
17. `20261208104737_revoke_direct_profile_inserts.sql`
18. `20261208105153_count_only_selected_answers_in_analytics.sql`
19. `20261208105649_move_privileged_rpc_implementations_to_private.sql`
20. `20261208110300_add_admin_audit_log_viewer.sql`

The live project migration ledger also includes the hardening steps applied during initial provisioning. Database privilege checks and a rollback-only analytics/role-guard smoke test are documented in `docs/QA.md`. The profile SELECT policies were consolidated to one owner/assigned-teacher/admin policy to avoid duplicate permissive SELECT policies. Do not execute these files against any other product database.

## Security model

- Every public table has Row Level Security enabled.
- Browser roles cannot insert profiles or update the role column; the trusted Auth trigger creates student profiles.
- New Auth accounts are students by default.
- Teacher/admin roles are assigned only by trusted administrative tooling.
- Correct answers are stored in the non-exposed `private.answer_keys` schema.
- Students cannot directly update attempt scores, statuses, or submission timestamps.
- Attempt creation is validated by a database trigger that enforces the student's role, exam assignment, availability window, and maximum attempt count.
- Answer writes are checked against the exact question and option in the active exam; database-side checks reject writes after the deadline.
- Exam submission is performed by the restricted `public.submit_attempt` invoker wrapper, which calls the checked private implementation. It calculates the score and marks an on-time submission as graded or a late submission as expired.
- Teacher answer keys are written through the ownership-checked `public.set_question_answer_key` invoker wrapper.
- Students can join a class through the restricted `public.join_class_by_code` RPC.
- Student, teacher, and admin login screens provide password-reset email requests; the shared reset page accepts the recovery session and updates the password.
- Supabase Auth URL Configuration must allow `https://tmshlpy-ai.github.io/floq/student/` and `https://tmshlpy-ai.github.io/floq/reset-password/`. Set the Site URL to `https://tmshlpy-ai.github.io/floq/`. This dashboard allow-list step is required before email confirmation and password recovery redirects work.
- The owner of an active attempt can read the minimum parent exam metadata needed to resume or submit it; question text remains deadline-bound.
- Question attachments live in a private Storage bucket. RLS ties file access to readable questions; the bucket accepts only JPG/PNG/WebP/PDF files up to 5 MB each.
- Public RPCs are `SECURITY INVOKER` wrappers; privileged implementations are kept in the non-exposed `private` schema, with role/ownership checks and execution revoked from `anon`/`public`.
- Teacher question-level analytics are returned as aggregates by a role- and ownership-checked RPC; only non-null selected answers are counted, and correct answer IDs are never returned to the browser.
- Admin user listing, teacher-role activation, and audit-log viewing are restricted to the `admin` role and recorded in `audit_logs`. A teacher cannot be demoted while they still own classes, exams, or question banks. The first admin must be assigned through a trusted database operation after verifying the owner account; self-promotion is not available.

## Password storage and strength

Use Supabase Auth for all account passwords. Supabase Auth hashes passwords with bcrypt and stores the derived hash; FLOQ must never create a custom table for raw passwords, log passwords, or expose password hashes to the browser. A live aggregate-only check confirmed that the existing Auth account has a non-empty password hash. The original password cannot be retrieved from the hash; use the password-reset flow if it needs to be changed.

Leaked-password protection through HaveIBeenPwned is available only on Supabase Pro and above, not the current Free plan. Keep the project on Free unless the owner explicitly approves a paid plan. As a free-plan mitigation, review the minimum password length and password requirements available under Authentication settings. These are dashboard controls, not SQL migrations.

## First administrator — completed

At the time of the initial bootstrap, the platform owner confirmed that the confirmed Auth account belonged to them. The guarded first-admin bootstrap was executed successfully against this dedicated FLOQ project, and the owner's profile was verified as an email-confirmed administrator. Current account counts can change as accounts are added; see `docs/QA.md` for the latest live role and confirmation checks.

The owner's account can now sign in through the admin portal:
`https://tmshlpy-ai.github.io/floq/admin/`

Do not expose the bootstrap as a public RPC or share the owner's admin credentials. New accounts are students by default; create a separate teacher account through the signup page and activate it from the protected admin portal.

For a future recovery only, if the admin profile is intentionally removed and no admin remains, use the guarded procedure in `supabase/bootstrap_first_admin.sql` after verifying the owner's identity. Never run it against another product database.

## Auth dashboard settings still required

Open the Auth URL Configuration page:
https://supabase.com/dashboard/project/oeurmdrvohdnhmsemgll/auth/url-configuration

Set:

- Site URL: `https://tmshlpy-ai.github.io/floq/`
- Redirect URL: `https://tmshlpy-ai.github.io/floq/student/`
- Redirect URL: `https://tmshlpy-ai.github.io/floq/reset-password/`

Also review the available minimum password length and password strength controls in Authentication settings. Do not follow prompts to upgrade to a paid plan for leaked-password protection.

These are dashboard-level settings; they have not been changed through the database because they are not ordinary SQL settings.

## Current MVP boundary

The student portal supports Auth sign-up/sign-in, profile/grade setup, class-code enrollment, published MCQ exams, answer saving, a visible countdown, restoring any open attempt after a refresh, automatic time expiry, submission, and results.

The teacher portal supports sign-in for accounts already assigned the teacher role, class creation, multi-question/four-option MCQ exam authoring, reusable question banks, private image/PDF question attachments, publishing, basic student result review, and UTF-8 CSV export. Student/teacher/admin password recovery UI and a shared reset page are implemented. Teacher account provisioning UI, expanded analytics, additional question types, and production-grade end-to-end tests remain follow-up work. The current question-bank flow supports reusing saved questions in new exams and appending them to existing exams before the first attempt; question links are locked once attempts exist.

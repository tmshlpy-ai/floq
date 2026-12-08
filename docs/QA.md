# FLOQ quality checks

## Latest deployment verification
- GitHub Actions run #210 (ID `48144276973`) for commit `7403f11a578fd429e876579b6fcd80ddb39b5693` completed successfully.
- Both `build` and `deploy` jobs succeeded.
- Dependency audit, static build, exported-page smoke checks, Pages artifact upload, and GitHub Pages deployment all succeeded.
- This verifies deployment of that commit, not every authenticated application workflow.

## Automated and public-page checks
- The workflow runs `npm audit --audit-level=high`, `npm run build`, and `node scripts/smoke-check.mjs`.
- Smoke checks cover the homepage, 404, student, teacher, admin, and password-reset exports.
- The public homepage and separate student, teacher, and admin routes were previously fetched successfully.
- Homepage metadata includes Arabic canonical/Open Graph information and structured educational-organization/site data.
- Student, teacher, and admin routes are intentionally excluded from search indexing. The sitemap is limited to public pages.

## Current Supabase state
Verified against the dedicated FLOQ Supabase project:
- Project status was previously confirmed as `ACTIVE_HEALTHY`; PostgreSQL 17.
- All 21 recorded migrations were present at the last migration-ledger review.
- All 15 exposed `public` tables have RLS enabled (15/15).
- Education catalog: 3 stages, 12 grades, 7 subjects.
- Current profile counts at this review: 2 administrators, 1 teacher, and 1 student.
- The student profile is assigned to grade four. This confirms a student profile exists; it does not prove a successful browser sign-in.
- One class currently exists, but there are no class memberships.
- Two published grade-four practice exams exist: general science and mathematics, 10 multiple-choice questions each, four options per question, private answer keys, explanations, difficulty labels, 20-minute duration, and 3 allowed attempts. The questions are experimental samples and are not certified against a national syllabus.
- Database counts at this review: 2 exams, 20 exam-question links, 21 total questions, 3 question banks, 0 attempts, and 0 saved answers.
- The owner asked that the practice-question solving be treated as completed for the current handoff. The database still contains no submitted attempt records, so this is not independently evidenced by the application attempt history.
- `anon` and `authenticated` have no direct read/write grants on `private.answer_keys`.
- Browser roles cannot insert profiles directly or update `profiles.role`.
- Public RPC endpoints use `SECURITY INVOKER`; privileged implementations are in the non-exposed `private` schema with role and ownership checks.
- The question attachment bucket is private and restricts uploads to JPG, PNG, WebP, and PDF files up to 5 MiB.
- Role-guard, class-code enrollment, answer-key setting, attempt submission, and teacher analytics were previously exercised in rollback-only database tests. These are not substitutes for authenticated browser end-to-end tests.
- Password handling is delegated to Supabase Auth. No application table stores raw passwords, and the application does not expose password hashes.
- No service-role key is included in the browser bundle.

## Security and cost notes
- Supabase Auth leaked-password protection remains disabled. Supabase documents this as a Pro-plan-and-above feature; do not upgrade or incur charges without explicit owner approval.
- The informational finding for `private.answer_keys` (RLS enabled, no policies, no direct browser-role grants) is intentional.
- Performance advisor unused-index findings are expected while tables have little data; do not remove indexes without workload evidence.
- FLOQ remains on the free hosting/database path. No paid service, paid domain, or automatic paid upgrade has been introduced.

## Remaining release checks
- Verify actual browser sign-in for administrator, teacher, and student accounts.
- Verify the teacher can create/manage a class, share its join code, create a question bank, publish an exam, and view student analytics.
- Have the grade-four student join the existing class, then verify the complete timed exam flow: start, save answers, resume, submit, grading, and teacher-side results. Current database state has no membership or attempt rows.
- Test confirmation and password-recovery email delivery end-to-end. Saving SMTP settings alone does not prove delivery.
- Complete a broader accessibility audit and mobile-device review.
- Verify Google Search Console ownership and submit `https://tmshlpy-ai.github.io/floq/sitemap.xml` from the owner's account. Google controls indexing and does not guarantee immediate inclusion.
- Monitor free-tier quotas before increasing usage.

## Release status
The latest documented build and deployment are successful. FLOQ is deployed and the core database protections are in place, but the authenticated end-to-end workflows, live email delivery, full accessibility/mobile review, and Google Search Console verification remain unverified. Do not describe the platform as 100% complete until these checks pass.

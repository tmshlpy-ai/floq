# FLOQ quality checks

## Automated deployment checks

The GitHub Actions workflow runs:

1. `npm audit --audit-level=high`.
2. `npm run build`.
3. `node scripts/smoke-check.mjs` to verify the exported home, 404, student, teacher, admin, and password-reset pages.

Latest verified deployment at this review: GitHub Actions run #206 (ID `48131093882`) for commit `cca62bf9226ff496f181cfb35bc2374fd0ca0ecb` completed with conclusion `success`. The build and deploy jobs succeeded.

A live public-page fetch also succeeded for the homepage and the student, teacher, and admin routes. The homepage metadata is Arabic and includes canonical/Open Graph information. Student, teacher, and admin pages return `noindex, nofollow, noarchive`, as intended.

## Live database and security checks

Verified against the dedicated FLOQ Supabase project:

- Project status: `ACTIVE_HEALTHY`.
- All 21 recorded migrations are present in the migration ledger.
- The 15 tables in the exposed `public` schema all have RLS enabled (15/15); no public table was found without RLS.
- The public education catalog currently contains 3 stages, 12 grades, and 7 subjects.
- Current profiles: 2 administrators and 1 teacher; all 3 corresponding Auth accounts are email-confirmed. This verifies database roles and email-confirmation state only, not successful browser sign-in.
- The platform owner confirmed that the teacher profile `محمد سامي` / `sodaje4124@kruat.com` is the intended teacher account. Its live profile role is `teacher` and its Auth email is confirmed. The teacher portal still needs an actual sign-in and workflow test by the account holder.
- **Training content was added on 2026-12-08:** two published grade-four practice exams, one in general science and one in arithmetic; 10 multiple-choice questions per exam (20 total), four options per question, one private answer key and an explanation per question, difficulty labels, and 10 points per exam. Both exams are clearly labeled as experimental practice, not official or curriculum-verified assessments.
- Validation query confirmed both exams have 10 linked questions, 10 answer keys, 10 four-option questions, 10 explanations, and valid difficulty values. This is database-content validation; it does not prove that a real student can start, answer, submit, and receive a grade in the browser.
- There are still no real student profiles, class memberships, attempts, or answer records. A complete student-to-teacher end-to-end workflow therefore remains unverified.
- `anon` and `authenticated` have no direct read/write grants on `private.answer_keys`.
- Browser roles cannot insert profiles directly or update `profiles.role`.
- Public RPC endpoints use `SECURITY INVOKER`; privileged implementations are in the non-exposed `private` schema with role and ownership checks.
- The question attachment bucket is private and restricts uploads to JPG, PNG, WebP, and PDF files up to 5 MiB.
- Role-guard, class-code enrollment, answer-key setting, attempt submission, and teacher analytics were previously exercised in rollback-only database tests. These tests do not replace live browser end-to-end tests using the actual accounts.
- Password handling is delegated to Supabase Auth; no application table stores raw passwords and no password hashes are selected or exposed by the application.

### Current security advisor findings

- One warning remains: Supabase Auth leaked-password protection is disabled. Supabase documents this as a Pro-plan-and-above feature, so it cannot be enabled while FLOQ remains on the Free plan. Do not upgrade or incur charges without the owner's explicit approval.
- One informational finding is intentional: `private.answer_keys` has RLS enabled with no policies and no direct browser-role grants.
- The performance advisor currently reports unused indexes. Since the education tables are still nearly empty, this is expected at this stage; do not remove indexes without workload evidence.

## Remaining release checks

- Perform actual browser sign-in tests for the administrator, teacher, and student accounts. The database roles are confirmed, but the assistant has not signed into these accounts and cannot verify their passwords or sessions.
- Confirm the teacher account belongs to the intended teacher and that the teacher can create a class and publish an exam.
- Create and verify a student account, join a class, take a timed exam, submit it, and verify grading and teacher reports. This is the main remaining exam workflow check.
- Review and expand the training content, then add reviewed, curriculum-aligned educational content. The current practice questions are generic samples, not verified against a specific national syllabus or term.
- Test email confirmation and password recovery end-to-end. SMTP configuration alone is not proof that email delivery works.
- Complete a broader accessibility audit and mobile-device review.
- Google Search Console ownership has not yet been verified. After the owner completes Google verification, submit `https://tmshlpy-ai.github.io/floq/sitemap.xml`. Google controls indexing and does not guarantee immediate inclusion.

No service-role key is included in the browser bundle. No paid service or paid deployment has been introduced.

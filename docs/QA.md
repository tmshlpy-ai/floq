# FLOQ quality checks

## Automated deployment checks

The GitHub Actions workflow runs, in order:

1. `npm audit --audit-level=high`.
2. `npm run build`.
3. `node scripts/smoke-check.mjs` to verify the exported home, 404, student, teacher, admin, and password-reset pages.

The workflow must complete both the build and GitHub Pages deploy jobs successfully before a release is considered published.

## Database security checks

Verified against the live FLOQ Supabase project:

- All 15 tables in the exposed `public` schema have RLS enabled.
- `anon` and `authenticated` have no direct read/write grants on `private.answer_keys`.
- Browser roles cannot insert profiles directly.
- The `authenticated` role cannot update `profiles.role`.
- `anon` cannot execute admin RPCs or the teacher question analytics RPC.
- Public RPC endpoints use `SECURITY INVOKER`; privileged `SECURITY DEFINER` implementations were moved into the non-exposed `private` schema. Their internal role and ownership checks were re-tested in a rollback-only transaction.
- The profile read policies are consolidated into one SELECT policy for owners, assigned teachers, and admins.
- The question attachment bucket is private and restricts uploads to JPG, PNG, WebP, and PDF files up to 5 MiB.
- The admin portal RPCs were exercised inside a rollback-only transaction with temporary admin, teacher, and student users: admin listing returned all three, role activation updated the student and wrote an audit log, the audit-log RPC returned the recorded change, and self-demotion was rejected.
- The public invoker wrappers for class-code enrollment, answer-key setting, attempt submission, and teacher question analytics were exercised end-to-end inside a rollback-only transaction using temporary Auth users, class, exam, question, answer key, attempt, and answer rows. The student joined the teacher's class, submitted a correct answer, and the teacher analytics returned one response, one correct answer, and 100% accuracy. The test also verified that a student cannot call teacher analytics. The transaction was rolled back, leaving no test users or content in the project.
- Latest live issue scan: one warning remains — Supabase Auth leaked-password protection is disabled. Enable it in the Supabase Dashboard before production use: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection

## Remaining release checks

- One confirmed Auth account now exists and its profile role is `student`. Verify that this account belongs to the platform owner before using the one-time first-admin bootstrap in `docs/SUPABASE_SETUP.md`; do not promote an unverified account.
- Add the exact Auth redirect URLs in Supabase Dashboard as documented in `docs/SUPABASE_SETUP.md`, then test confirmation and password recovery using the real account.
- Create separate teacher and student test accounts and run full browser end-to-end tests for signup, login, class enrollment, exam publication, timed submission, grading, and reports.
- Run a broader accessibility audit and mobile-device review.
- Create a real class and publish a test exam only after a verified teacher account exists.

The `private.answer_keys` schema is intentionally inaccessible to browser roles; no direct grants are provided.

No service-role key is included in the browser bundle. No paid service or paid deployment has been introduced.

# FLOQ quality checks

## Automated deployment checks

The GitHub Actions workflow is configured to run:

1. `npm audit --audit-level=high`.
2. `npm run build`.
3. `node scripts/smoke-check.mjs` to verify the exported home, 404, student, teacher, admin, and password-reset pages.

A release is not considered published until the build and GitHub Pages deployment are confirmed successful. The latest documentation-only commit `ea1876ad5f11eb6c840cc63a2f7d44c7ad224107` was confirmed by GitHub Actions run #192: dependency audit, static build, exported-page smoke tests, artifact upload, and GitHub Pages deployment all completed successfully.

## Database security checks

Verified against the live FLOQ Supabase project:

- All 15 tables in the exposed `public` schema have RLS enabled.
- `anon` and `authenticated` have no direct read/write grants on `private.answer_keys`.
- Browser roles cannot insert profiles directly.
- The `authenticated` role cannot update `profiles.role`.
- `anon` cannot execute admin RPCs or the teacher question analytics RPC.
- Public RPC endpoints use `SECURITY INVOKER`; privileged `SECURITY DEFINER` implementations are in the non-exposed `private` schema, with internal role and ownership checks.
- The profile read policies are consolidated into one SELECT policy for owners, assigned teachers, and admins.
- The question attachment bucket is private and restricts uploads to JPG, PNG, WebP, and PDF files up to 5 MiB.
- Admin RPCs and role-guard paths were previously exercised in rollback-only tests with temporary admin, teacher, and student users.
- Class-code enrollment, answer-key setting, attempt submission, and teacher question analytics were previously exercised end-to-end in a rollback-only transaction. The test verified correct grading and that students cannot call teacher analytics.
- The live first-admin bootstrap has now been completed after the platform owner confirmed that the sole confirmed account belongs to them. The live profile role is `admin`; the account is email-confirmed.
- Password handling is delegated to Supabase Auth. A privacy-preserving live SQL check confirmed one Auth user and one non-empty password hash; the hash itself was not selected or exposed. Supabase Auth uses bcrypt password hashing. No application table for raw passwords is required.
- Latest live security advisor scan: one warning remains — Supabase Auth leaked-password protection is disabled. Supabase documents this as a Pro-plan-and-above feature, so it cannot be enabled while FLOQ remains on the Free plan. Do not upgrade or incur charges without the owner's explicit approval. This is a documented free-tier limitation, not an unfinished free-plan setup task. Configure the minimum password length and password requirements available in the Free dashboard.
- One informational advisor finding is intentional: `private.answer_keys` has RLS enabled with no policies and no direct browser-role grants.

## Remaining release checks

- The owner has confirmed the Supabase Auth Site URL and Redirect URL allow-list were configured as documented in `docs/SUPABASE_SETUP.md`. The Auth settings are not independently readable through the available Supabase project API; verify them in the dashboard while testing email confirmation and password recovery.
- Review the Auth password settings in the dashboard and set a suitable minimum length and strength requirements using only controls available on the Free plan. Do not enable a paid plan or enter billing details.
- Sign in through the admin portal using the owner's existing credentials; the database role is active, but a browser session test has not been performed by this workflow.
- Create a separate teacher account through student signup, then activate it from the protected admin portal. Do not share the owner's admin credentials with teachers.
- Create a student test account and run browser end-to-end tests for signup, login, class enrollment, exam publication, timed submission, grading, and reports.
- Create a test class and publish a test exam only after a separate teacher account has been activated.
- Run a broader accessibility audit and mobile-device review.
- Confirm a successful GitHub Pages deployment for the latest commit before announcing the latest release.

No service-role key is included in the browser bundle. No paid service or paid deployment has been introduced.

# Smart Test + FLOQ unified edition

This branch is the isolated integration workspace for the new Smart Test platform. The original Smart Test Supabase project and the original FLOQ main branch are not modified by this work.

## Source of truth and UI direction
- The latest available Smart Test student page (Library version 7, updated 5 Dec 2026) is archived at `legacy-smart-test-source/index.html`.
- The latest available Smart Test teacher/administration page (Library version 3, updated 5 Dec 2026) is archived at `legacy-smart-test-source/teacher.html`.
- The Smart Test handoff and production/database notes are archived at `legacy-smart-test-source/SMART_TEST_PROJECT_HANDOFF.txt`.
- Smart Test's S logo, Arabic RTL presentation, student-first home/dashboard, teacher/admin separation, exam/result terminology and its operational improvements are the intended UX baseline.
- FLOQ's Next.js + Supabase implementation remains the functional foundation for typed questions, classes, question banks, exam windows, autosave/resume, manual grading, learning centre, certificates, parent portal, course/school directories, reports, teacher tools, administration, PWA and accessibility work.

## Safety boundaries
- Do not point this unified edition at the original Smart Test database `pgaxtparyylxouvieyci`.
- Do not point this edition at either original production website or replace their deployments.
- This branch currently uses the dedicated FLOQ database project `oeurmdrvohdnhmsemgll`; changes to its production data/schema must be additive, reviewed and tested. No destructive migration is allowed.
- Existing Smart Test account IDs, login sessions and historical attempts are not automatically interchangeable with FLOQ auth IDs/schema. Data migration must be staged separately; do not copy password hashes, credentials, service-role keys or secrets.
- Preserve original MCQ / true-false keys and old attempts. Never invent missing answer keys or convert old questions in a way that changes historical results.
- Do not add paid tiers, paid APIs, required credit cards or services that can cause charges.

## Smart Test feature parity to keep
- Student registration/login and persistent account sessions; personal grade/stage profile.
- Separate student and teacher/admin portals; administrator-managed roles.
- Exam catalogue by grade and subject; start, timer, submission, saved attempts and result history.
- Teacher exam editor, student management, attempts/submission status, performance and CSV exports.
- Manual grading for essay and non-objective question types.
- Student messages/support to the platform owner, moderation/read status and spam throttling.
- Login history and administration audit trail.
- Responsive mobile layout and Smart Test S visual language.

## FLOQ functionality that must remain available in Smart Test
- Eight question types and their validated grading engines.
- Question banks, templates, Word/Excel/CSV import, attachments and source provenance.
- Classes and join codes, assignments/learning content, notifications and parent portal.
- Student portfolio, achievements/certificates, learning progress, mistake review and leaderboards.
- Teacher reports/analytics, teacher applications, tools and professional profiles.
- Admin settings, institution catalog, school directory, health/support services and audit review.
- Offline/PWA support, accessibility and public SEO routes.

## Database compatibility mapping
- Smart Test `profiles.full_name/grade` maps to FLOQ `profiles.display_name/grade_id`.
- Smart Test `exam_attempts` maps to FLOQ `attempts`; Smart Test question-to-exam linkage maps to FLOQ `exam_questions`.
- Smart Test `question_options.option_text` maps to FLOQ `question_options.body`; answer keys remain server-only in a private schema.
- Existing portal features must use FLOQ's row-level-security and portal-specific auth storage keys. Do not expose answer keys or student data to other students.
- New Smart Test-specific message/login-history features should be added as additive RLS-protected tables/RPCs or mapped onto FLOQ's existing support/audit services; never bypass RLS.

## Live Smart Test source snapshot (read-only inspection, 2026-12-09)

The currently connected original Smart Test project `pgaxtparyylxouvieyci` was inspected without changing it. Its current data is larger than the older handoff snapshot:
- 278 profile rows: 277 anonymous student accounts and 1 password-based administrator account.
- 23 exams, 733 questions, 2,932 options, and 498 stored answer keys.
- 205 exam attempts and 3,818 saved attempt answers.
- 4 messages in `site_messages`.

The original database has 277 anonymous student Auth identities. Supabase does not expose their passwords for migration, and their UUIDs are referenced by profiles, attempts, answers, device claims and audit records. Copying only the profile rows would orphan the historical attempts; copying UUIDs into the other project's `auth.users` table is not a safe migration. Preserve this source project untouched and build an explicit account-claim / identity-mapping migration before moving these records. Until that exists, do not tell students their old sessions or credentials work in the new database.

The source project also reports security warnings related to anonymous-role RLS policies, SECURITY DEFINER RPC grants and leaked-password protection. These were inspected but not changed; any remediation must preserve the anonymous-student login model and be tested against role-specific policies.

## Verification gates
1. TypeScript check, unit tests, production build and Playwright E2E must pass on this branch.
2. Verify anonymous/non-admin users cannot access administration routes or privileged RPCs.
3. Verify all eight question types, timer, autosave/resume, submit, result history and manual grading.
4. Verify student messages are visible only to the sender and authorized staff.
5. Verify student and teacher sessions remain isolated.
6. Deploy this branch only to a separate Smart Test Vercel project after the build checks pass.
7. Keep both original production deployments unchanged.

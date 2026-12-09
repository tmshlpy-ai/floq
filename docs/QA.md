# FLOQ quality checks

## Latest deployment verification
- Latest application commit: `473f887d4cb859b3f4290c612243358b787be70e`.
- GitHub Actions run #226 (ID `48152912710`) completed successfully on 2026-12-08.
- Both `build` and `deploy` jobs succeeded.
- Dependency audit, Next.js static build, exported-page smoke checks, Pages artifact upload, and GitHub Pages deployment all succeeded.
- This verifies the deployed static build; it does not replace authenticated browser tests for every role.

## Live exam flow — verified 2026-12-08
- A real student exam attempt is now present in the live FLOQ database.
- Exam: `اختبار تدريبي تجريبي في العلوم - الصف الرابع`.
- Attempt status: `graded`; submitted timestamp is saved.
- Ten answer rows are saved for the attempt.
- Recorded result: 5.00 / 10.00.
- This confirms the student start, answer persistence, submission, and automatic grading path for this attempt.
- The attempt belongs to a grade-four student profile. No class membership rows exist yet, so class-code enrollment is still unverified and must not be inferred from the exam attempt.
- The sample exam questions are experimental and are not certified against a national syllabus.

## Automated and public-page checks
- The workflow runs `npm audit --audit-level=high`, `npm run build`, and `node scripts/smoke-check.mjs`.
- Smoke checks cover the homepage, 404, student, teacher, admin, and password-reset exports.
- Homepage metadata includes Arabic canonical/Open Graph information and structured educational-organization/site data.
- Student, teacher, and admin routes are intentionally excluded from search indexing. The sitemap is limited to public pages.

## Current Supabase state
- Dedicated Supabase project `FLOQ` is `ACTIVE_HEALTHY`, PostgreSQL 17, on the Free plan.
- Migration ledger contains 25 migrations after the teacher-application RPC hardening migration.
- All 15 exposed `public` tables have RLS enabled.
- Education catalog: 3 stages, 12 grades, 7 subjects.
- Current profile counts: 2 administrators, 1 teacher, and 5 students.
- One class exists and there are currently 0 class memberships.
- Two published grade-four practice exams exist (science and mathematics), 10 multiple-choice questions each, four options per question, 20-minute duration, and 3 allowed attempts.
- Current live exam data includes 1 graded attempt and 10 saved answers.
- Correct answers are held in the non-exposed `private.answer_keys` schema. Browser roles have no direct grants on that table.
- Browser roles cannot insert profiles directly or update `profiles.role`.
- The question attachment bucket is private and restricts uploads to JPG, PNG, WebP, and PDF files up to 5 MiB.
- No service-role key is included in the browser bundle.
- `teacher_applications` intentionally has no direct table grants for `anon` or `authenticated`; it is accessed through guarded RPCs only.

## Security and cost notes
- The four teacher-application public RPCs now use `SECURITY INVOKER` wrappers; their guarded implementations are in the non-exposed `private` schema. Direct execution by `anon` is revoked. The Supabase warning for exposed SECURITY DEFINER RPCs is cleared.
- The `reviewed_by` foreign key now has a covering partial index.
- Supabase security advisor currently reports leaked-password protection disabled. Supabase makes that feature available on paid plans; do not upgrade or incur charges. Keep FLOQ on the Free plan.
- Informational RLS-without-policy findings for `private.answer_keys` and `public.teacher_applications` are intentional because browser roles have no direct table privileges.
- Unused-index notices are informational on this small dataset; do not remove indexes without workload evidence.
- No paid service, paid domain, or automatic paid upgrade has been introduced.

## Remaining release checks
- Verify authenticated browser sign-in and persistent return sessions for student, teacher, and admin accounts.
- Complete a teacher-side live test: create/manage a class, share its join code, student joins, create a question bank, publish an exam, and view student results/analytics.
- Verify class enrollment is persisted in `class_members`; currently there are no memberships.
- Test confirmation and password-recovery email delivery end-to-end. Dashboard SMTP/redirect configuration and actual email delivery are not yet independently verified.
- Complete broader accessibility and mobile-device reviews.
- Verify Google Search Console ownership and submit `https://tmshlpy-ai.github.io/floq/sitemap.xml` from the owner's account. Google controls indexing and does not guarantee immediate inclusion.
- Add comparison reports by grade, class, and time period; this remains a product roadmap item.
- Continue monitoring Free-tier quotas before increasing usage.

## Release status
FLOQ is deployed, the live student exam submission and grading path is now verified, and the database health check is clean. It is not yet accurate to call the entire platform 100% complete: class enrollment, full teacher/admin browser workflows, live email delivery, persistent-session verification across roles, mobile/accessibility review, Google Search Console ownership, and comparison reports remain outstanding.

## Additional services rollout — 2026-12-09
- Added RLS-protected tables for teacher public profiles and content submissions, student portfolios, practical rubrics and assessments, video resources, exam schedules, user issue reports, platform feedback, and an Egyptian university directory.
- Added student portfolio, support/feedback, public resource directory, teacher resource/profile submission, and admin service-desk routes.
- Teacher-submitted materials require explicit rights confirmation and remain pending until admin review. Teacher profiles are not publicly visible until approved. Video resources are drafts until a teacher publishes them through a future moderation control.
- The university directory starts empty by design; no unverified institution records are seeded. It needs curated official data.
- These are initial service workflows, not completion of the full requested roadmap. Word/Excel parsing, AI PDF question generation, AI essay grading, English localization, practical student submission/scoring workflow, full exam schedule management, NVDA/Edge/Safari device tests, real offline exam interruption, and 500-concurrent-user load testing remain outstanding.

- Added a user-triggered PWA install/help control. Browser support and installation acceptance still need device-specific checks.
- Approved teacher content can now be publicly listed; public video resources are readable only when published. The university directory intentionally remains empty until verified official entries are curated.


## Teacher and academic directory updates — 2026-12-09
- Teacher tools now include profile submission, rights-confirmed content submission, schedule publication, draft practical rubrics, and scoring for students enrolled in the teacher's own classes.
- The admin service desk can approve public teacher profiles and submitted content, triage issue reports, and review user feedback.
- Added a manual admin health page that checks the signed-in admin session, browser online state, a database query, and service-worker registration. It is not continuous external uptime monitoring or automatic rollback.
- Seeded 28 Egyptian public-university directory entries from the published official accredited-institutions list. These are university-level entries only; faculty, department, study year, and specialty data remain explicitly marked as being completed and verified. Source: https://sis.gov.eg/en/egyptians-abroad-portal/education/university-education/updated-list-of-accredited-higher-education-institutions/
- The directory now has cascading filters for governorate, university, faculty, department, degree/year, and subject; its deeper filters will populate as verified academic records are added.
- Remaining release gates: real NVDA/Edge/Safari testing, actual offline exam recovery, and quota-safe load tests are still manual. AI PDF generation and AI essay grading are not implemented; no paid AI API has been added.


## Safe health telemetry — 2026-12-09
- Added a render-error boundary event containing only the signed-in user id, current route, and a fixed safe event code. Raw exception text, stack traces, passwords, tokens, and submitted form content are not stored.
- Admin health page now displays the latest safe health events. The check remains manual and is not an external monitoring service or automated rollback system.


## Direct Word and Excel import — current implementation
- CSV, XLSX (first worksheet), and DOCX (structured Word table) are accepted in the teacher question-bank importer.
- XLSX is parsed in-browser using read-excel-file 9.3.25 via its single-thread browser entry point; DOCX text is extracted with mammoth 1.13.1.
- Files are limited to 5 MB and imports to 100 questions. The first ExcelJS package attempt failed the production build and was not deployed; it was replaced with the browser-specific parser before the next release attempt.


## Isolated portal sessions — 2026-12-09
- Student, teacher, admin, and parent clients use four distinct Supabase Auth storage keys, with a fifth isolated recovery client used only to receive password-reset links. Portal routes use their matching client so signing in to one role does not overwrite another portal's stored session.
- Teacher/admin password-reset links carry a portal selector. The reset page transfers the one-time recovery session from the isolated recovery client into the requested portal client before changing the password.
- Unit test checks that all four storage keys are unique. Manual sign-in/reload/logout tests with four real accounts in one browser are still required; users may need to sign in once again in each portal after this change.

- Student portfolio now displays practical assessment scores and teacher feedback. The resource page lists approved teacher video submissions in its video library; only approved links are shown publicly.


## Accessibility improvements — 2026-12-09
- Added explicit accessible names to the new student portfolio, teacher tools, resource directory, support forms, and admin report-status control.
- Added automated axe-core WCAG 2.1 A/AA scans for the student portfolio, support page, and resource directory in the Chromium, Firefox, and WebKit Playwright projects.
- NVDA with a real Windows screen reader remains a manual acceptance test; automated axe scans do not replace screen-reader testing.


## Public homepage and school directory update — 2026-12-09
- Replaced the public landing page with a redesigned Arabic-first layout: clearer student/teacher entry points, four education pathways, feature cards, accessible FAQ controls, and a mobile-first responsive layout.
- Added a public `/schools/` directory with search, governorate/type filters, 27-governorate coverage status, and verified-only records. Added the route to the public sitemap and smoke/E2E checks.
- Current verified school coverage is still 11 entries in Kafr El Sheikh only. The remaining governorates are explicitly marked pending; no unverified school names were fabricated.
- Added 24 historical Tanta University Sports Sciences summer-course leads from an official 2024/2025 announcement. They are inactive and `needs_review` until reconciled against the current 2026/2027 course-code and study-plan records; they are not shown as current student courses.
- Automated deployment and browser regression checks are running for these changes. Device-specific PWA install acceptance and physical NVDA/Safari/Edge testing remain manual release gates.


## Password exposure screening — 2026-12-09
- Centralized the free Have I Been Pwned Pwned Passwords range check and fixed response line parsing.
- Student, teacher, and parent sign-up plus password recovery fail closed when a password is exposed or the privacy-preserving check is unavailable.
- The client hashes locally and sends only the first five SHA-1 characters with response padding; the password and full hash are never sent. The official API is free and supports k-anonymity.
- Automated unit tests cover a known exposed password, a clean range response, service unavailability, and password complexity.
- Supabase Auth's native leaked-password protection remains a Free-plan limitation. The app-level screen is a compensating control, not a replacement for server-side Auth enforcement, and the Supabase dashboard warning may remain.

## Expanded browser coverage — 2026-12-09
- CI now includes Microsoft Edge compatibility smoke tests plus mobile viewport suites using Pixel 7 (Chromium) and iPhone 13 (WebKit) emulation.
- The existing Chromium, Firefox, and WebKit full suites remain enabled.
- These are automated browser-engine/emulation checks. Real NVDA screen-reader acceptance and physical Safari/Edge device checks remain manual release gates.


## Exam scheduling and reusable templates — 2026-12-09
- Teachers can now set an optional opening and closing window when publishing an exam. Both times are required together and closing must be after opening.
- The student portal displays the opening/closing times and disables a new attempt outside the window. Existing in-progress attempts remain resumable.
- The database's `private.can_start_exam` policy function independently checks published status, opening/closing timestamps, student role, and grade before an attempt can be created.
- Added a teacher-owned `exam_templates` table with RLS and a dashboard flow to save/reuse selected questions from one question bank with grade, subject, and duration.
- Unit tests cover exam-window boundaries. Adaptive question selection based on live performance is still not implemented.

## Current curriculum and archive coverage snapshot
- School exams: 4 grade-specific exam sets are currently published; full coverage across all school grades and subjects is not complete.
- Sports-science courses: 36 active courses are published across Benha, Beni Suef, and Minia; 42 additional rows are inactive and require review across Assiut, Capital, and Tanta. Tanta's 24 rows are historical summer 2024/2025 leads and must be reconciled against the 2026/2027 study plan before activation.
- Verified school directory: 11 entries in Kafr El Sheikh only; all other governorates are shown as pending official data.
- Past-paper archive: source/original-paper validation remains a manual editorial task; never label a paper as original without a traceable official source.

## Remaining release gates
- Real-device install acceptance on Android Chrome and iOS Safari; browser automation validates manifest, icons, and service-worker registration but does not press the native install UI on physical devices.
- NVDA screen-reader testing with a Windows/NVDA device and physical Safari/Edge checks.
- Manual internet-disconnect test during a real exam, including answer sync and final submission after reconnect.
- Exhaustive manual test of every question type through both teacher authoring and student answering; automated/unit coverage is partial.
- Adaptive exams, AI-generated exams from PDF, and AI essay grading are not shipped. No paid AI API or unapproved billing dependency is introduced.
- English localization is incomplete.
- Google index coverage is not confirmed. Sitemap, robots, canonical metadata, and public structured data are published; an exact `site:` search returned no indexed result at the time of review.
- Arab-world expansion research is deliberately deferred until core release gates are closed.


## Grade-specific exam expansion — 2026-12-09
- Published a new original 50-question Grade 2 Preparatory Arabic practice exam aligned to the official 2026/2027 Ministry assessment book.
- Verified in the live database: 50 linked questions, 200 answer options, and 50 private correct-answer keys; duration 60 minutes and two attempts.
- The exam explicitly states its limited scope (Unit 1 and selected grammar/spelling topics), and does not claim to cover the entire semester.
- Source: Ministry PDF for Grade 2 Preparatory Arabic, Term 1 2026/2027. All question wording is original rather than copied from the textbook.


## Database advisor review — 2026-12-09
- Applied indexes for the 15 foreign keys flagged by the Supabase performance advisor, including schedule, templates, reports, practical assessments, teacher submissions, and video resources.
- The security advisor still reports the native Supabase Auth leaked-password protection warning because it is unavailable on the Free plan; app-level k-anonymity screening is enabled as a compensating control.
- RLS-enabled tables in the private schema and the parent-link/application tables intentionally have no direct client policies; access is restricted to trusted database functions/RPCs. Do not add broad client policies to silence an informational lint.


## Scheduled exam offline-sync grace — 2026-12-09
- The student timer now uses the earlier of the exam duration deadline and the scheduled closing time.
- Answer writes are blocked after the earlier of the duration deadline or scheduled closing time plus a 15-minute reconnection window. The UI auto-submits at the deadline; the grace exists only so locally cached answers can sync after a brief outage. Final submission is still marked expired when the actual deadline has passed.
- Final submission after the scheduled close is marked `expired` by the database, even when the saved answers are graded. A real-device airplane-mode test remains mandatory to validate the complete flow.


## Grade-specific exam expansion — Grade 2 Primary Arabic — 2026-12-09
- Added a 50-question original Arabic exam for Grade 2 Primary, Term 1 2026/2027, based on the Ministry's official assessment book.
- Verified in the live database: 50 questions, 200 distinct options, 50 private answer keys; 60 minutes and two attempts.
- Scope includes reading and manners, healthy habits, singular/dual, solar/lunar lam, distant demonstratives, and imperative forms. It is explicitly a selected-topics practice test, not the full semester.


## Grade-specific exam expansion — Grade 3 Preparatory Arabic — 2026-12-09
- Added 50 original Arabic questions aligned to selected Grade 3 Preparatory Term 1 topics in the Ministry assessment book.
- The question set covers family respect, sportsmanship in «أغلى من الذهب», friendship, youth, active/passive participles, transitive/intransitive verbs, weak alif, and persuasive writing.
- Scope is explicitly selected topics, not the full semester. The exam is published for the matching grade and subject.


## Grade-specific exam expansion — Grade 3 Primary Arabic — 2026-12-09
- Added 50 original Arabic questions aligned to selected Grade 3 Primary Term 1 topics in the Ministry assessment book.
- The exam covers planting and environmental care, perseverance, hidden teamwork, success habits, question words, demonstratives, and syllabic awareness.
- Verified in the live database: 50 questions, 200 answer options, and 50 private answer keys; 60 minutes and two attempts. Scope is selected topics, not the full semester.


## Grade-specific exam expansion — Grade 5 Primary Arabic — 2026-12-09
- Added 50 original Arabic questions aligned to selected Grade 5 Primary Term 1 topics in the Ministry assessment book.
- The exam covers Nile conservation, problem-solving, giving, direct objects, hamzat al-qat/wal-wasl, and formal letters.
- Verified in the live database: 50 questions, 200 answer options, and 50 private answer keys; 60 minutes and two attempts. Scope is selected topics, not the full semester.


## Grade-specific exam expansion — Grade 1 Primary Arabic — 2026-12-09
- Added a 30-question foundation assessment appropriate to early primary learners.
- Covers classroom manners, family vocabulary, letter recognition, blending letters into words, common words, and body parts.
- Verified in the live database: 30 questions, 120 answer options, and 30 private answer keys; 30 minutes and two attempts.
- The source is a publicly hosted copy of the Ministry assessment book; the catalog identifies it as a mirror rather than an original Ministry-domain URL.


## Grade 5 Arabic source provenance correction — 2026-12-09
- Replaced an unverified guessed Ministry blob URL with a verified catalog page that identifies the file as the Ministry's 2026/2027 Grade 5 Arabic assessment book.
- The source is now explicitly labeled as a third-party mirror/catalog page attributing the file to the Ministry; it is not presented as a direct Ministry-domain PDF.


## Grade 3 Primary Arabic source provenance correction — 2026-12-09
- Replaced an unverified guessed Ministry blob URL with a verified catalog page that identifies the Grade 3 Primary Arabic assessment book as Ministry content.
- The source is explicitly labeled as a third-party mirror/catalog page, not a direct Ministry-domain PDF.


## Grade 1 Primary Arabic source provenance correction — 2026-12-09
- Updated the foundation exam to reference the verified Ministry-hosted Grade 1 Primary Arabic assessment book URL rather than the third-party mirror.


## Grade-specific exam expansion — Grade 1 Secondary Arabic — 2026-12-09
- Added 30 original questions based on the Ministry's Week 7 2026/2027 Arabic assessment file.
- Scope: Hassan ibn Thabit poetry, active participle, simile, and the novel Abu al-Fawaris Antar.
- Verified in the live database: 30 questions, 120 answer options, and 30 private answer keys; 45 minutes and two attempts. This is a weekly-topic practice test, not a full-semester exam.


## Grade-specific exam expansion — Grade 2 Secondary Arabic — 2026-12-09
- Added 20 original questions based on the Ministry's Week 1 2026/2027 Arabic assessment file.
- Scope: Mu'allaqat literature, antithesis and مقابلة, present-tense mood, and functional writing (comment and invitation).
- Verified in the live database: 20 questions, 80 answer options, and 20 private answer keys; 30 minutes and two attempts. This is a weekly-topic practice test, not a full-semester exam.


## Published exam catalog integrity — 2026-12-09
- Live database check: 14 published exams total, including 12 grade-specific curriculum/topic sets and two general practice tests.
- Coverage: 11 of 12 school grade levels; Grade 3 Secondary is the only grade without a 2026/2027 curriculum-specific set because a verified current-year Ministry assessment/model source was not available at the time of this check.
- Integrity query returned no issues: every question in the published catalog has exactly four distinct options and exactly one private answer key.

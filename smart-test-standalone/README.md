# SMART TEST — isolated standalone source

This directory isolates the latest recovered SMART TEST student and administration portals from the FLOQ application in the same repository.

- Student entry: `/index.html` (also rewritten from `/student`).
- Teacher/admin entry: `/teacher.html` (also rewritten from `/teacher`).
- Student source recovered from the Dec 9, 2026 Library version `student.html`.
- Admin source recovered from the Dec 9, 2026 Library version `admin-restored.html`.
- Supabase project used by both historical portals: `pgaxtparyylxouvieyci`.

## Safety status

This is an isolated source snapshot, not a verified production release. It still connects to the existing SMART TEST production Supabase project. Do not point a public production domain at it until schema compatibility, authentication, RLS, teacher/admin access, student exam submission, and all original production routes have been verified. No production database migrations or user-data changes are included here.

The Vercel Git integration available to the current Vercel team does not include the `tmshlpy-ai` GitHub namespace. A Git-linked Vercel project creation attempt was rejected by Vercel with `repo_no_access`. This branch is not deployed automatically. Keep it separate from `main` until CI and manual acceptance checks pass.


Static JavaScript parsing and route configuration are checked by `.github/workflows/smart-test-standalone-verify.yml`.

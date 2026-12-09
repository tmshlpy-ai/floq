# SMART TEST — isolated standalone source

This directory isolates the legacy SMART TEST student and teacher portals from the FLOQ application in the same repository.

- Student entry: `/index.html` (also rewritten from `/student`).
- Teacher/admin entry: `/teacher.html` (also rewritten from `/teacher`).
- Supabase project used by this historical source: `pgaxtparyylxouvieyci`.

## Safety status

This is an isolated source snapshot copied from `legacy-smart-test-source`, not a verified production release. It still talks to the existing SMART TEST production Supabase project. Do not point a new production domain at it until schema compatibility, authentication, RLS, teacher/admin access, student exam submission, and current production routes have been verified. No production database migrations or user-data changes are included here.

The Vercel Git integration currently does not have access to repository `tmshlpy-ai/floq` from the intended team, so this branch is not deployed automatically. Keep this branch separate from `main` until CI and manual acceptance checks pass.

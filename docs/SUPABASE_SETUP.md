# FLOQ Supabase setup

- Dedicated project: `FLOQ`
- Project ref: `oeurmdrvohdnhmsemgll`
- Region: `eu-central-1`
- Project quote at creation: `$0/month`
- API URL: `https://oeurmdrvohdnhmsemgll.supabase.co`

The browser app uses the publishable key in `lib/supabase.ts`. Publishable keys are intended for browser use; never put a service-role or secret key in frontend code.

## Database migrations

The database was provisioned directly in the dedicated FLOQ project. Ordered source migrations are in `supabase/migrations/`:

1. `202612080001_initial_floq_schema.sql`
2. `202612080002_harden_exam_attempt_permissions.sql`
3. `202612080003_seed_catalog_and_indexes.sql`
4. `202612080004_add_exam_submission_and_class_join.sql`
5. `202612080005_restrict_exam_visibility_to_assigned_students.sql`
6. `202612080006_allow_teachers_to_view_their_students_profiles.sql`

The live project has also been checked against the security and performance advisors. The `SECURITY DEFINER` RPCs are intentional: each verifies the signed-in user, checks ownership/role, uses an empty search path, and has execution revoked from `anon`/`public`. Do not execute the migration files against any other product database.

## Security model

- Every public table has Row Level Security enabled.
- New Auth accounts are students by default.
- Teacher/admin roles are assigned only by trusted administrative tooling.
- Correct answers are stored in the non-exposed `private.answer_keys` schema.
- Students cannot directly update attempt scores, statuses, or submission timestamps.
- Exam submission is performed by the restricted `public.submit_attempt` RPC.
- Teacher answer keys are written through the ownership-checked `public.set_question_answer_key` RPC.
- Students can join a class through the restricted `public.join_class_by_code` RPC.

## Current MVP boundary

The student portal supports Auth sign-up/sign-in, profile/grade setup, class-code enrollment, published MCQ exams, answer saving, submission, and results.

The teacher portal supports sign-in for accounts already assigned the teacher role, class creation, multi-question/four-option MCQ exam authoring, publishing, and basic student result review. Teacher account provisioning UI, expanded analytics, a visible countdown timer, and production-grade end-to-end tests remain follow-up work.

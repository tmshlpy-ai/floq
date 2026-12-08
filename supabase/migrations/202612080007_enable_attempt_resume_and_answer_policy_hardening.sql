-- Keep an existing in-progress exam readable to its own student so refreshes
-- and reconnects can resume the attempt, but never beyond the attempt deadline.
DROP POLICY IF EXISTS "published exams readable by assigned students" ON public.exams;
CREATE POLICY "published exams readable by assigned students" ON public.exams
FOR SELECT TO authenticated
USING (
  (teacher_id = (SELECT auth.uid()) AND (SELECT private.is_teacher_or_admin()))
  OR (
    status = 'published'
    AND published_at IS NOT NULL
    AND (starts_at IS NULL OR starts_at <= now())
    AND (ends_at IS NULL OR ends_at > now())
    AND (grade_id IS NULL OR grade_id = (
      SELECT p.grade_id FROM public.profiles p WHERE p.id = (SELECT auth.uid())
    ))
    AND (
      class_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.class_members cm
        WHERE cm.class_id = exams.class_id
          AND cm.student_id = (SELECT auth.uid())
      )
    )
    AND (SELECT private.current_role()) = 'student'::public.account_role
  )
  OR EXISTS (
    SELECT 1
    FROM public.attempts a
    WHERE a.exam_id = exams.id
      AND a.student_id = (SELECT auth.uid())
      AND a.status = 'in_progress'::public.attempt_status
      AND a.submitted_at IS NULL
      AND (
        exams.duration_minutes IS NULL
        OR now() < a.started_at + make_interval(mins => exams.duration_minutes)
      )
  )
  OR (SELECT private.is_admin())
);

-- Also keep the question text accessible only while that student's own attempt
-- is still in progress and within its allotted duration.
DROP POLICY IF EXISTS "questions visible to bank owner or assigned students" ON public.questions;
CREATE POLICY "questions visible to bank owner or assigned students" ON public.questions
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.question_banks qb
    WHERE qb.id = questions.bank_id
      AND qb.teacher_id = (SELECT auth.uid())
  )
  OR EXISTS (
    SELECT 1
    FROM public.exam_questions eq
    JOIN public.exams e ON e.id = eq.exam_id
    JOIN public.profiles p ON p.id = (SELECT auth.uid())
    WHERE eq.question_id = questions.id
      AND e.status = 'published'
      AND e.published_at IS NOT NULL
      AND (e.starts_at IS NULL OR e.starts_at <= now())
      AND (e.ends_at IS NULL OR e.ends_at > now())
      AND (e.grade_id IS NULL OR e.grade_id = p.grade_id)
      AND (
        e.class_id IS NULL
        OR EXISTS (
          SELECT 1 FROM public.class_members cm
          WHERE cm.class_id = e.class_id
            AND cm.student_id = p.id
        )
      )
      AND (SELECT private.current_role()) = 'student'::public.account_role
  )
  OR EXISTS (
    SELECT 1
    FROM public.exam_questions eq
    JOIN public.exams e ON e.id = eq.exam_id
    JOIN public.attempts a ON a.exam_id = e.id
    WHERE eq.question_id = questions.id
      AND a.student_id = (SELECT auth.uid())
      AND a.status = 'in_progress'::public.attempt_status
      AND a.submitted_at IS NULL
      AND (
        e.duration_minutes IS NULL
        OR now() < a.started_at + make_interval(mins => e.duration_minutes)
      )
  )
  OR (SELECT private.is_admin())
);

-- Defense in depth: correlate the answer row to the exact question assigned
-- to this attempt, and ensure the chosen option belongs to that question.
DROP POLICY IF EXISTS "students insert answers in own active attempts" ON public.answers;
CREATE POLICY "students insert answers in own active attempts" ON public.answers
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.attempts a
    JOIN public.exams e ON e.id = a.exam_id
    JOIN public.exam_questions eq
      ON eq.exam_id = a.exam_id
     AND eq.question_id = answers.question_id
    WHERE a.id = answers.attempt_id
      AND a.student_id = (SELECT auth.uid())
      AND a.status = 'in_progress'::public.attempt_status
      AND a.submitted_at IS NULL
      AND (
        e.duration_minutes IS NULL
        OR now() < a.started_at + make_interval(mins => e.duration_minutes)
      )
  )
  AND (
    answers.selected_option_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.question_options qo
      WHERE qo.id = answers.selected_option_id
        AND qo.question_id = answers.question_id
    )
  )
);

DROP POLICY IF EXISTS "students update answers in own active attempts" ON public.answers;
CREATE POLICY "students update answers in own active attempts" ON public.answers
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.attempts a
    JOIN public.exams e ON e.id = a.exam_id
    JOIN public.exam_questions eq
      ON eq.exam_id = a.exam_id
     AND eq.question_id = answers.question_id
    WHERE a.id = answers.attempt_id
      AND a.student_id = (SELECT auth.uid())
      AND a.status = 'in_progress'::public.attempt_status
      AND a.submitted_at IS NULL
      AND (
        e.duration_minutes IS NULL
        OR now() < a.started_at + make_interval(mins => e.duration_minutes)
      )
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.attempts a
    JOIN public.exams e ON e.id = a.exam_id
    JOIN public.exam_questions eq
      ON eq.exam_id = a.exam_id
     AND eq.question_id = answers.question_id
    WHERE a.id = answers.attempt_id
      AND a.student_id = (SELECT auth.uid())
      AND a.status = 'in_progress'::public.attempt_status
      AND a.submitted_at IS NULL
      AND (
        e.duration_minutes IS NULL
        OR now() < a.started_at + make_interval(mins => e.duration_minutes)
      )
  )
  AND (
    answers.selected_option_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.question_options qo
      WHERE qo.id = answers.selected_option_id
        AND qo.question_id = answers.question_id
    )
  )
);

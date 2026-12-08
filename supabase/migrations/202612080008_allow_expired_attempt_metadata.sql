-- Let a student read only the parent exam metadata for any own in-progress
-- attempt, including an expired one, so the UI can show its deadline and submit it.
-- Question text remains protected by the separate deadline-bound questions policy.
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
  )
  OR (SELECT private.is_admin())
);

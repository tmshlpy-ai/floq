CREATE OR REPLACE FUNCTION private.exam_has_complete_answer_key(p_exam_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private', 'pg_temp'
AS $$
  SELECT EXISTS (SELECT 1 FROM public.questions q WHERE q.exam_id=p_exam_id)
  AND NOT EXISTS (
    SELECT 1 FROM public.questions q
    WHERE q.exam_id=p_exam_id
      AND q.question_type IN ('multiple_choice','true_false')
      AND (
        (SELECT count(*) FROM public.question_options o WHERE o.question_id=q.id)<2
        OR NOT EXISTS (
          SELECT 1 FROM public.question_keys k
          JOIN public.question_options o ON o.id=k.correct_option_id AND o.question_id=q.id
          WHERE k.question_id=q.id
        )
      )
  );
$$;

UPDATE public.exams e
SET student_ready=private.exam_has_complete_answer_key(e.id);

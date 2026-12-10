-- Persist student answers on the server while an attempt is active.
-- Late submissions can only be graded from answers saved before the server deadline.
CREATE OR REPLACE FUNCTION public.save_exam_attempt_answers(
  p_attempt_id uuid,
  p_answers jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'pg_temp'
AS $function$
DECLARE
  v_attempt public.exam_attempts%rowtype;
  v_exam_status text;
  v_exam_ready boolean;
  v_duration integer;
  v_deadline timestamptz;
  v_item jsonb;
  v_question_id uuid;
  v_option_id uuid;
  v_answer_text text;
  v_clear boolean;
  v_saved integer := 0;
BEGIN
  IF NOT private.is_registered_user() THEN
    RAISE EXCEPTION 'يجب تسجيل الدخول بحساب طالب';
  END IF;
  IF p_answers IS NULL OR jsonb_typeof(p_answers) <> 'array' THEN
    RAISE EXCEPTION 'قائمة الإجابات غير صحيحة';
  END IF;

  SELECT * INTO v_attempt
  FROM public.exam_attempts
  WHERE id = p_attempt_id
  FOR UPDATE;

  IF NOT FOUND OR v_attempt.student_id <> auth.uid() THEN
    RAISE EXCEPTION 'محاولة الاختبار غير متاحة';
  END IF;
  IF v_attempt.status <> 'in_progress' THEN
    RAISE EXCEPTION 'لا يمكن حفظ إجابات محاولة تم تسليمها';
  END IF;

  SELECT status, duration_minutes, student_ready
    INTO v_exam_status, v_duration, v_exam_ready
  FROM public.exams
  WHERE id = v_attempt.exam_id;

  IF v_exam_status <> 'published' THEN
    RAISE EXCEPTION 'الاختبار غير منشور';
  END IF;
  IF v_exam_ready IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'هذا الاختبار قيد مراجعة مفاتيح الإجابة';
  END IF;

  v_deadline := v_attempt.started_at + make_interval(mins => v_duration) + interval '2 minutes';
  IF now() > v_deadline THEN
    RAISE EXCEPTION 'انتهت مهلة حفظ الإجابات على الخادم';
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_answers)
  LOOP
    v_question_id := nullif(v_item->>'questionId', '')::uuid;
    IF v_question_id IS NULL OR NOT EXISTS (
      SELECT 1 FROM public.questions q
      WHERE q.id = v_question_id AND q.exam_id = v_attempt.exam_id
    ) THEN
      RAISE EXCEPTION 'يوجد سؤال لا يتبع هذا الاختبار';
    END IF;

    v_option_id := nullif(v_item->>'optionId', '')::uuid;
    v_answer_text := nullif(v_item->>'answerText', '');
    v_clear := coalesce((v_item->>'clear')::boolean, false)
      OR (v_option_id IS NULL AND v_answer_text IS NULL);

    IF v_option_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.question_options o
      WHERE o.id = v_option_id AND o.question_id = v_question_id
    ) THEN
      RAISE EXCEPTION 'يوجد اختيار لا يتبع السؤال';
    END IF;

    IF v_clear THEN
      DELETE FROM public.attempt_answers
      WHERE attempt_id = p_attempt_id AND question_id = v_question_id;
    ELSE
      INSERT INTO public.attempt_answers(
        attempt_id, question_id, selected_option_id, answer_text,
        answered_at, is_correct, points_awarded
      )
      VALUES (
        p_attempt_id, v_question_id, v_option_id, v_answer_text,
        now(), NULL, NULL
      )
      ON CONFLICT (attempt_id, question_id) DO UPDATE
      SET selected_option_id = EXCLUDED.selected_option_id,
          answer_text = EXCLUDED.answer_text,
          answered_at = now(),
          is_correct = NULL,
          points_awarded = NULL;
      v_saved := v_saved + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object('success', true, 'saved', v_saved, 'saved_at', now());
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_my_attempt_answers(p_attempt_id uuid)
RETURNS TABLE(
  question_id uuid,
  selected_option_id uuid,
  answer_text text,
  answered_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'pg_temp'
AS $function$
BEGIN
  IF NOT private.is_registered_user() THEN
    RAISE EXCEPTION 'يجب تسجيل الدخول بحساب طالب';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.exam_attempts a
    WHERE a.id = p_attempt_id AND a.student_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'محاولة الاختبار غير متاحة';
  END IF;

  RETURN QUERY
  SELECT aa.question_id, aa.selected_option_id, aa.answer_text, aa.answered_at
  FROM public.attempt_answers aa
  WHERE aa.attempt_id = p_attempt_id
  ORDER BY aa.answered_at, aa.question_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.submit_exam_attempt_from_saved(p_attempt_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'pg_temp'
AS $function$
DECLARE
  v_attempt public.exam_attempts%rowtype;
  v_exam_status text;
  v_exam_ready boolean;
  v_duration integer;
  v_deadline timestamptz;
  v_question record;
  v_choice_id uuid;
  v_answer_text text;
  v_student_answer text;
  v_correct_answer text;
  v_correct boolean;
  v_has_saved boolean;
  v_score numeric(8,2) := 0;
  v_max numeric(8,2) := 0;
  v_manual_max numeric(8,2) := 0;
  v_answer_count integer := 0;
  v_manual_count integer := 0;
  v_saved_count integer := 0;
  v_review jsonb := '[]'::jsonb;
BEGIN
  IF NOT private.is_registered_user() THEN
    RAISE EXCEPTION 'يجب تسجيل الدخول بحساب طالب';
  END IF;

  SELECT * INTO v_attempt
  FROM public.exam_attempts
  WHERE id = p_attempt_id
  FOR UPDATE;

  IF NOT FOUND OR v_attempt.student_id <> auth.uid() THEN
    RAISE EXCEPTION 'محاولة الاختبار غير متاحة';
  END IF;
  IF v_attempt.status <> 'in_progress' THEN
    RAISE EXCEPTION 'تم تسليم هذا الاختبار بالفعل';
  END IF;

  SELECT status, duration_minutes, student_ready
    INTO v_exam_status, v_duration, v_exam_ready
  FROM public.exams
  WHERE id = v_attempt.exam_id;

  IF v_exam_status <> 'published' THEN
    RAISE EXCEPTION 'الاختبار غير منشور';
  END IF;
  IF v_exam_ready IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'هذا الاختبار قيد مراجعة مفاتيح الإجابة ولا يمكن تسليمه حاليًا';
  END IF;

  v_deadline := v_attempt.started_at + make_interval(mins => v_duration) + interval '2 minutes';
  IF now() <= v_deadline THEN
    RAISE EXCEPTION 'لم تنته مهلة التسليم العادية بعد';
  END IF;

  SELECT count(*) INTO v_saved_count
  FROM public.attempt_answers aa
  WHERE aa.attempt_id = p_attempt_id AND aa.answered_at <= v_deadline;

  IF v_saved_count = 0 THEN
    RAISE EXCEPTION 'انتهى وقت الاختبار ولم تصل إجابات محفوظة إلى الخادم قبل انتهاء المهلة. احتفظ بالمسودة المحلية وتواصل مع المعلم.';
  END IF;

  FOR v_question IN
    SELECT q.id, q.body, q.points, q.question_type,
           k.correct_option_id, k.correct_text,
           o.option_text AS correct_option_text
    FROM public.questions q
    LEFT JOIN public.question_keys k ON k.question_id = q.id
    LEFT JOIN public.question_options o ON o.id = k.correct_option_id
    WHERE q.exam_id = v_attempt.exam_id
    ORDER BY q.position
  LOOP
    v_answer_count := v_answer_count + 1;
    v_choice_id := NULL;
    v_answer_text := NULL;
    v_student_answer := NULL;

    SELECT aa.selected_option_id, aa.answer_text
      INTO v_choice_id, v_answer_text
    FROM public.attempt_answers aa
    WHERE aa.attempt_id = p_attempt_id
      AND aa.question_id = v_question.id
      AND aa.answered_at <= v_deadline
    LIMIT 1;
    v_has_saved := FOUND;

    IF v_choice_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.question_options o
      WHERE o.id = v_choice_id AND o.question_id = v_question.id
    ) THEN
      RAISE EXCEPTION 'يوجد اختيار محفوظ لا يتبع السؤال';
    END IF;

    IF v_question.question_type IN ('short_answer', 'essay', 'tournament', 'matching')
       OR v_question.correct_option_id IS NULL THEN
      v_manual_count := v_manual_count + 1;
      v_manual_max := v_manual_max + v_question.points;
      v_student_answer := coalesce(v_answer_text, 'لم تتم الإجابة');
      IF v_has_saved THEN
        UPDATE public.attempt_answers
        SET is_correct = NULL, points_awarded = NULL
        WHERE attempt_id = p_attempt_id AND question_id = v_question.id;
      ELSE
        INSERT INTO public.attempt_answers(
          attempt_id, question_id, selected_option_id, answer_text,
          is_correct, points_awarded
        )
        VALUES (p_attempt_id, v_question.id, NULL, NULL, NULL, NULL)
        ON CONFLICT (attempt_id, question_id) DO NOTHING;
      END IF;
    ELSE
      v_correct := v_choice_id IS NOT NULL AND v_choice_id = v_question.correct_option_id;
      v_max := v_max + v_question.points;
      IF v_correct THEN
        v_score := v_score + v_question.points;
      END IF;
      SELECT option_text INTO v_student_answer
      FROM public.question_options
      WHERE id = v_choice_id AND question_id = v_question.id;
      v_student_answer := coalesce(v_student_answer, 'لم تتم الإجابة');

      IF v_has_saved THEN
        UPDATE public.attempt_answers
        SET is_correct = v_correct,
            points_awarded = CASE WHEN v_correct THEN v_question.points ELSE 0 END
        WHERE attempt_id = p_attempt_id AND question_id = v_question.id;
      ELSE
        INSERT INTO public.attempt_answers(
          attempt_id, question_id, selected_option_id, answer_text,
          is_correct, points_awarded
        )
        VALUES (p_attempt_id, v_question.id, NULL, NULL, false, 0)
        ON CONFLICT (attempt_id, question_id) DO NOTHING;
      END IF;
    END IF;

    v_correct_answer := coalesce(
      v_question.correct_option_text,
      v_question.correct_text,
      'تُراجع يدويًا وفق عناصر الإجابة'
    );
    v_review := v_review || jsonb_build_array(jsonb_build_object(
      'question_id', v_question.id,
      'question', v_question.body,
      'student_answer', coalesce(v_student_answer, 'لم تتم الإجابة'),
      'correct_answer', v_correct_answer,
      'manual', (
        v_question.question_type IN ('short_answer', 'essay', 'tournament', 'matching')
        OR v_question.correct_option_id IS NULL
      )
    ));
  END LOOP;

  IF v_answer_count = 0 THEN
    RAISE EXCEPTION 'لا توجد أسئلة في هذا الاختبار';
  END IF;

  UPDATE public.exam_attempts
  SET score = v_score,
      max_score = v_max + v_manual_max,
      manual_max_score = v_manual_max,
      manual_score = 0,
      manual_reviewed_at = NULL,
      status = 'submitted',
      submitted_at = now()
  WHERE id = p_attempt_id;

  RETURN jsonb_build_object(
    'success', true,
    'score', v_score,
    'max_score', v_max + v_manual_max,
    'auto_max_score', v_max,
    'manual_max_score', v_manual_max,
    'manual_score', 0,
    'total_max_score', v_max + v_manual_max,
    'percentage', CASE
      WHEN v_max + v_manual_max > 0
      THEN round(v_score / (v_max + v_manual_max) * 100)
      ELSE 0
    END,
    'manual_questions', v_manual_count,
    'late_submission_from_saved_answers', true,
    'review', v_review
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.save_exam_attempt_answers(uuid, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_attempt_answers(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_exam_attempt_from_saved(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_exam_attempt_answers(uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_attempt_answers(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_exam_attempt_from_saved(uuid) TO authenticated;

DROP POLICY IF EXISTS questions_read_published_or_admin ON public.questions;
CREATE POLICY questions_read_published_or_admin ON public.questions
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.exams e
    WHERE e.id=questions.exam_id
      AND (
        (e.status='published' AND e.student_ready=true
         AND (e.starts_at IS NULL OR e.starts_at<=now())
         AND (e.ends_at IS NULL OR e.ends_at>now())
         AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=(SELECT auth.uid()) AND p.role='student'))
        OR private.current_user_is_admin()
      )
  )
);

DROP POLICY IF EXISTS question_options_read_published_or_admin ON public.question_options;
CREATE POLICY question_options_read_published_or_admin ON public.question_options
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.questions q
    JOIN public.exams e ON e.id=q.exam_id
    WHERE q.id=question_options.question_id
      AND (
        (e.status='published' AND e.student_ready=true
         AND (e.starts_at IS NULL OR e.starts_at<=now())
         AND (e.ends_at IS NULL OR e.ends_at>now())
         AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=(SELECT auth.uid()) AND p.role='student'))
        OR private.current_user_is_admin()
      )
  )
);

DROP POLICY IF EXISTS exam_attempts_insert_own_published ON public.exam_attempts;
CREATE POLICY exam_attempts_insert_own_published ON public.exam_attempts
FOR INSERT TO authenticated
WITH CHECK (
  student_id=(SELECT auth.uid())
  AND status='in_progress'
  AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=(SELECT auth.uid()) AND p.role='student')
  AND EXISTS (
    SELECT 1 FROM public.exams e
    WHERE e.id=exam_attempts.exam_id AND e.status='published' AND e.student_ready=true
      AND (e.starts_at IS NULL OR e.starts_at<=now())
      AND (e.ends_at IS NULL OR e.ends_at>now())
  )
);

CREATE OR REPLACE FUNCTION public.submit_exam_attempt(p_attempt_id uuid,p_answers jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog','public','private','auth','pg_temp'
AS $function$
DECLARE
  v_attempt public.exam_attempts%rowtype;
  v_exam_status text;
  v_exam_ready boolean;
  v_duration integer;
  v_question record;
  v_choice_id uuid;
  v_answer_text text;
  v_student_answer text;
  v_correct_answer text;
  v_correct boolean;
  v_score numeric(8,2):=0;
  v_max numeric(8,2):=0;
  v_manual_max numeric(8,2):=0;
  v_answer_count integer:=0;
  v_manual_count integer:=0;
  v_review jsonb:='[]'::jsonb;
BEGIN
  IF NOT private.is_registered_user() THEN RAISE EXCEPTION 'يجب تسجيل الدخول بحساب طالب'; END IF;
  IF jsonb_typeof(p_answers)<>'array' THEN RAISE EXCEPTION 'قائمة الإجابات غير صحيحة'; END IF;
  SELECT * INTO v_attempt FROM public.exam_attempts WHERE id=p_attempt_id FOR UPDATE;
  IF NOT FOUND OR v_attempt.student_id<>auth.uid() THEN RAISE EXCEPTION 'محاولة الاختبار غير متاحة'; END IF;
  IF v_attempt.status<>'in_progress' THEN RAISE EXCEPTION 'تم تسليم هذا الاختبار بالفعل'; END IF;
  SELECT status,duration_minutes,student_ready INTO v_exam_status,v_duration,v_exam_ready
  FROM public.exams WHERE id=v_attempt.exam_id;
  IF v_exam_status<>'published' THEN RAISE EXCEPTION 'الاختبار غير منشور'; END IF;
  IF v_exam_ready IS DISTINCT FROM true THEN RAISE EXCEPTION 'هذا الاختبار قيد مراجعة مفاتيح الإجابة ولا يمكن تسليمه حاليًا'; END IF;
  IF now()>v_attempt.started_at+make_interval(mins=>v_duration+2) THEN RAISE EXCEPTION 'انتهى وقت الاختبار'; END IF;
  DELETE FROM public.attempt_answers WHERE attempt_id=p_attempt_id;
  FOR v_question IN
    SELECT q.id,q.body,q.points,q.question_type,k.correct_option_id,k.correct_text,o.option_text AS correct_option_text
    FROM public.questions q
    LEFT JOIN public.question_keys k ON k.question_id=q.id
    LEFT JOIN public.question_options o ON o.id=k.correct_option_id
    WHERE q.exam_id=v_attempt.exam_id ORDER BY q.position
  LOOP
    v_answer_count:=v_answer_count+1;v_choice_id:=NULL;v_answer_text:=NULL;v_student_answer:=NULL;
    SELECT NULLIF(a->>'answerText','') INTO v_answer_text
    FROM jsonb_array_elements(p_answers) AS a WHERE a->>'questionId'=v_question.id::text LIMIT 1;
    IF v_question.question_type IN ('short_answer','essay','tournament','matching') THEN
      INSERT INTO public.attempt_answers(attempt_id,question_id,answer_text,is_correct,points_awarded)
      VALUES(p_attempt_id,v_question.id,v_answer_text,NULL,NULL);
      v_manual_count:=v_manual_count+1;v_manual_max:=v_manual_max+v_question.points;
      v_student_answer:=coalesce(v_answer_text,'لم تتم الإجابة');
    ELSE
      SELECT NULLIF(a->>'optionId','')::uuid INTO v_choice_id
      FROM jsonb_array_elements(p_answers) AS a WHERE a->>'questionId'=v_question.id::text LIMIT 1;
      IF v_choice_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.question_options o WHERE o.id=v_choice_id AND o.question_id=v_question.id) THEN
        RAISE EXCEPTION 'يوجد اختيار لا يتبع السؤال';
      END IF;
      IF v_question.correct_option_id IS NULL THEN
        IF v_choice_id IS NOT NULL THEN SELECT option_text INTO v_student_answer FROM public.question_options WHERE id=v_choice_id AND question_id=v_question.id; END IF;
        INSERT INTO public.attempt_answers(attempt_id,question_id,selected_option_id,answer_text,is_correct,points_awarded)
        VALUES(p_attempt_id,v_question.id,v_choice_id,v_student_answer,NULL,NULL);
        v_manual_count:=v_manual_count+1;v_manual_max:=v_manual_max+v_question.points;
        v_student_answer:=coalesce(v_student_answer,'لم تتم الإجابة');
      ELSE
        v_correct:=v_choice_id IS NOT NULL AND v_choice_id=v_question.correct_option_id;
        v_max:=v_max+v_question.points;
        IF v_correct THEN v_score:=v_score+v_question.points; END IF;
        INSERT INTO public.attempt_answers(attempt_id,question_id,selected_option_id,is_correct,points_awarded)
        VALUES(p_attempt_id,v_question.id,v_choice_id,v_correct,CASE WHEN v_correct THEN v_question.points ELSE 0 END);
        SELECT option_text INTO v_student_answer FROM public.question_options WHERE id=v_choice_id;
        v_student_answer:=coalesce(v_student_answer,'لم تتم الإجابة');
      END IF;
    END IF;
    v_correct_answer:=coalesce(v_question.correct_option_text,v_question.correct_text,'تُراجع يدويًا وفق عناصر الإجابة');
    v_review:=v_review||jsonb_build_array(jsonb_build_object('question_id',v_question.id,'question',v_question.body,
      'student_answer',coalesce(v_student_answer,'لم تتم الإجابة'),'correct_answer',v_correct_answer,
      'manual',(v_question.question_type IN ('short_answer','essay','tournament','matching') OR v_question.correct_option_id IS NULL)));
  END LOOP;
  IF v_answer_count=0 THEN RAISE EXCEPTION 'لا توجد أسئلة في هذا الاختبار'; END IF;
  UPDATE public.exam_attempts SET score=v_score,max_score=v_max+v_manual_max,manual_max_score=v_manual_max,
    manual_score=0,manual_reviewed_at=NULL,status='submitted',submitted_at=now() WHERE id=p_attempt_id;
  RETURN jsonb_build_object('success',true,'score',v_score,'max_score',v_max+v_manual_max,
    'auto_max_score',v_max,'manual_max_score',v_manual_max,'manual_score',0,
    'total_max_score',v_max+v_manual_max,
    'percentage',CASE WHEN v_max+v_manual_max>0 THEN round(v_score/(v_max+v_manual_max)*100) ELSE 0 END,
    'manual_questions',v_manual_count,'review',v_review);
END;
$function$;

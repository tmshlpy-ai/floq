ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS student_ready boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION private.exam_has_complete_answer_key(p_exam_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private', 'pg_temp'
AS $$
  SELECT EXISTS (SELECT 1 FROM public.questions q WHERE q.exam_id = p_exam_id)
  AND NOT EXISTS (
    SELECT 1 FROM public.questions q
    WHERE q.exam_id = p_exam_id AND q.question_type = 'multiple_choice'
      AND (
        (SELECT count(*) FROM public.question_options o WHERE o.question_id = q.id) < 2
        OR NOT EXISTS (
          SELECT 1 FROM public.question_keys k
          JOIN public.question_options o ON o.id=k.correct_option_id AND o.question_id=q.id
          WHERE k.question_id=q.id
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION private.set_exam_student_ready_before_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private', 'pg_temp'
AS $$
BEGIN
  NEW.student_ready := private.exam_has_complete_answer_key(NEW.id);
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.refresh_exam_readiness_from_questions()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private', 'pg_temp'
AS $$
DECLARE v_exam_id uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN v_exam_id := OLD.exam_id; ELSE v_exam_id := NEW.exam_id; END IF;
  IF v_exam_id IS NOT NULL THEN
    UPDATE public.exams SET student_ready=private.exam_has_complete_answer_key(v_exam_id) WHERE id=v_exam_id;
  END IF;
  IF TG_OP='UPDATE' AND OLD.exam_id IS DISTINCT FROM NEW.exam_id THEN
    UPDATE public.exams SET student_ready=private.exam_has_complete_answer_key(OLD.exam_id) WHERE id=OLD.exam_id;
  END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION private.refresh_exam_readiness_from_question_child()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private', 'pg_temp'
AS $$
DECLARE v_old_question uuid; v_new_question uuid; v_old_exam uuid; v_new_exam uuid;
BEGIN
  IF TG_OP <> 'INSERT' THEN v_old_question := OLD.question_id; END IF;
  IF TG_OP <> 'DELETE' THEN v_new_question := NEW.question_id; END IF;
  IF v_old_question IS NOT NULL THEN SELECT exam_id INTO v_old_exam FROM public.questions WHERE id=v_old_question; END IF;
  IF v_new_question IS NOT NULL THEN SELECT exam_id INTO v_new_exam FROM public.questions WHERE id=v_new_question; END IF;
  IF v_old_exam IS NOT NULL THEN
    UPDATE public.exams SET student_ready=private.exam_has_complete_answer_key(v_old_exam) WHERE id=v_old_exam;
  END IF;
  IF v_new_exam IS NOT NULL AND v_new_exam IS DISTINCT FROM v_old_exam THEN
    UPDATE public.exams SET student_ready=private.exam_has_complete_answer_key(v_new_exam) WHERE id=v_new_exam;
  ELSIF v_new_exam IS NOT NULL AND v_old_exam IS NULL THEN
    UPDATE public.exams SET student_ready=private.exam_has_complete_answer_key(v_new_exam) WHERE id=v_new_exam;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS exams_student_ready_before_write ON public.exams;
CREATE TRIGGER exams_student_ready_before_write
BEFORE INSERT OR UPDATE ON public.exams
FOR EACH ROW EXECUTE FUNCTION private.set_exam_student_ready_before_write();

DROP TRIGGER IF EXISTS questions_refresh_exam_student_ready ON public.questions;
CREATE TRIGGER questions_refresh_exam_student_ready
AFTER INSERT OR UPDATE OR DELETE ON public.questions
FOR EACH ROW EXECUTE FUNCTION private.refresh_exam_readiness_from_questions();

DROP TRIGGER IF EXISTS question_options_refresh_exam_student_ready ON public.question_options;
CREATE TRIGGER question_options_refresh_exam_student_ready
AFTER INSERT OR UPDATE OR DELETE ON public.question_options
FOR EACH ROW EXECUTE FUNCTION private.refresh_exam_readiness_from_question_child();

DROP TRIGGER IF EXISTS question_keys_refresh_exam_student_ready ON public.question_keys;
CREATE TRIGGER question_keys_refresh_exam_student_ready
AFTER INSERT OR UPDATE OR DELETE ON public.question_keys
FOR EACH ROW EXECUTE FUNCTION private.refresh_exam_readiness_from_question_child();

UPDATE public.exams e SET student_ready=private.exam_has_complete_answer_key(e.id);

DROP POLICY IF EXISTS exams_read_published_or_admin ON public.exams;
CREATE POLICY exams_read_published_or_admin ON public.exams
FOR SELECT TO authenticated
USING (
  (
    status='published' AND student_ready=true
    AND (starts_at IS NULL OR starts_at<=now())
    AND (ends_at IS NULL OR ends_at>now())
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=(SELECT auth.uid()) AND p.role='student')
  )
  OR private.current_user_is_admin()
);

DROP FUNCTION IF EXISTS public.get_public_exam_catalog();
DROP FUNCTION IF EXISTS private.get_public_exam_catalog();
CREATE FUNCTION private.get_public_exam_catalog()
RETURNS TABLE(exam_id uuid,title text,description text,grade smallint,duration_minutes integer,subject_name text,question_count bigint,is_available boolean)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog','public','private','pg_temp'
AS $$
  SELECT e.id,e.title,e.description,e.grade,e.duration_minutes,s.name,
         (SELECT count(*) FROM public.questions q WHERE q.exam_id=e.id),e.student_ready
  FROM public.exams e JOIN public.subjects s ON s.id=e.subject_id
  WHERE e.status='published'
    AND (e.starts_at IS NULL OR e.starts_at<=now())
    AND (e.ends_at IS NULL OR e.ends_at>now())
  ORDER BY e.created_at DESC;
$$;

CREATE FUNCTION public.get_public_exam_catalog()
RETURNS TABLE(exam_id uuid,title text,description text,grade smallint,duration_minutes integer,subject_name text,question_count bigint,is_available boolean)
LANGUAGE sql STABLE
SET search_path TO 'pg_catalog','public','private','pg_temp'
AS $$ SELECT * FROM private.get_public_exam_catalog(); $$;

REVOKE ALL ON FUNCTION private.exam_has_complete_answer_key(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.set_exam_student_ready_before_write() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.refresh_exam_readiness_from_questions() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.refresh_exam_readiness_from_question_child() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.get_public_exam_catalog() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.get_public_exam_catalog() FROM PUBLIC,authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_exam_catalog() TO anon;

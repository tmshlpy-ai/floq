INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES (
  'smart-test-question-media',
  'smart-test-question-media',
  false,
  20971520,
  ARRAY['image/jpeg','image/png','image/webp','audio/mpeg','audio/mp4','audio/wav','video/mp4','video/webm']::text[]
)
ON CONFLICT(id) DO UPDATE SET
  public=false,
  file_size_limit=EXCLUDED.file_size_limit,
  allowed_mime_types=EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS smart_test_question_media_read ON storage.objects;
CREATE POLICY smart_test_question_media_read
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id='smart-test-question-media'
  AND EXISTS (
    SELECT 1 FROM public.questions q
    JOIN public.exams e ON e.id=q.exam_id
    WHERE q.id::text=(storage.foldername(objects.name))[2]
      AND (
        private.current_user_is_admin()
        OR (e.created_by=(SELECT auth.uid()) AND private.current_user_is_teacher())
        OR (
          e.status='published' AND e.student_ready=true
          AND (e.starts_at IS NULL OR e.starts_at<=now())
          AND (e.ends_at IS NULL OR e.ends_at>now())
          AND EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id=(SELECT auth.uid()) AND p.role='student' AND p.grade=e.grade
          )
        )
      )
  )
);

DROP POLICY IF EXISTS smart_test_question_media_upload ON storage.objects;
CREATE POLICY smart_test_question_media_upload
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id='smart-test-question-media'
  AND (storage.foldername(name))[1]=(SELECT auth.uid())::text
  AND EXISTS (
    SELECT 1 FROM public.questions q
    JOIN public.exams e ON e.id=q.exam_id
    WHERE q.id::text=(storage.foldername(objects.name))[2]
      AND (e.created_by=(SELECT auth.uid()) OR private.current_user_is_admin())
  )
);

DROP POLICY IF EXISTS smart_test_question_media_delete ON storage.objects;
CREATE POLICY smart_test_question_media_delete
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id='smart-test-question-media'
  AND EXISTS (
    SELECT 1 FROM public.questions q
    JOIN public.exams e ON e.id=q.exam_id
    WHERE q.id::text=(storage.foldername(objects.name))[2]
      AND (e.created_by=(SELECT auth.uid()) OR private.current_user_is_admin())
  )
);

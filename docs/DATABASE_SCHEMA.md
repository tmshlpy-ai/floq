# مخطط قاعدة البيانات — FLOQ

مخطط أولي مقترح؛ لم تُنشأ قاعدة بيانات بعد.

- profiles(user_id, display_name, role, created_at)
- education_stages(id, name, sort_order)
- grades(id, stage_id, name, sort_order)
- subjects(id, grade_id, name)
- classes(id, teacher_id, grade_id, subject_id, title)
- class_members(class_id, student_id, joined_at)
- question_banks(id, owner_id, subject_id, title)
- questions(id, bank_id, type, body, difficulty, points, explanation)
- question_options(id, question_id, body, is_correct, sort_order)
- exams(id, class_id, creator_id, title, duration_minutes, opens_at, closes_at, max_attempts, published)
- exam_questions(exam_id, question_id, points, sort_order)
- attempts(id, exam_id, student_id, started_at, submitted_at, status, score)
- answers(id, attempt_id, question_id, answer_json, awarded_points, feedback)
- audit_logs(id, actor_id, action, target_type, target_id, created_at)

استخدم UUID ومفاتيح خارجية وقيود uniqueness وتوقيت timestamptz. طبّق RLS لمنع وصول الطالب لإجابات النموذج قبل السماح، ولحصر المعلم في فصوله وطلابه.

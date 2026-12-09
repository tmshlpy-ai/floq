-- Internal draft QA bank covering all eight question types supported by the student renderer.
-- It is deliberately unpublished and has no student assignments.
with admin_user as (
 select id from public.profiles where role::text='admin' order by created_at limit 1
),
grade as (select id from public.grades where name='الصف الثالث الإعدادي' limit 1),
subject as (select id from public.subjects where name='اللغة العربية' limit 1),
bank as (
 insert into public.question_banks(teacher_id,grade_id,subject_id,title)
 select a.id,g.id,s.id,'بنك ضمان الجودة الداخلي – الأنواع الثمانية للأسئلة'
 from admin_user a cross join grade g cross join subject s
 where not exists(select 1 from public.question_banks qb where qb.title='بنك ضمان الجودة الداخلي – الأنواع الثمانية للأسئلة')
 returning id
),
chosen_bank as (
 select id from bank
 union all
 select id from public.question_banks where title='بنك ضمان الجودة الداخلي – الأنواع الثمانية للأسئلة'
 limit 1
),
question_seed(sort_order,body,question_type,question_config,explanation) as (
 values
 (1,'[اختبار داخلي] اختر عاصمة مصر.','multiple_choice','{}'::jsonb,'سؤال اختيار من متعدد للتحقق من عرض الخيارات والتصحيح.'),
 (2,'[اختبار داخلي] القاهرة عاصمة مصر.','true_false','{}'::jsonb,'سؤال صح أو خطأ.'),
 (3,'[اختبار داخلي] اكتب اسم عاصمة مصر.','short_answer','{}'::jsonb,'إجابة قصيرة تقبل صيغة الإجابة المحددة.'),
 (4,'[اختبار داخلي] اشرح في سطرين أهمية القراءة.','essay','{}'::jsonb,'إجابة مقالية تنتظر تصحيح المعلم.'),
 (5,'[اختبار داخلي] صِل كل عنصر بوصفه الصحيح.','matching',jsonb_build_object('left_items',jsonb_build_array('الماء','الهواء'),'right_items',jsonb_build_array('سائل','غاز')),'مطابقة عنصرين مع وصفهما.'),
 (6,'[اختبار داخلي] أكمل: عاصمة مصر هي ____، ويمر بها نهر ____.','fill_blank',jsonb_build_object('blank_count',2),'ملء فراغين بإجابتين نصيتين.'),
 (7,'[اختبار داخلي] رتّب الكلمات لتكوين جملة مفيدة.','ordering',jsonb_build_object('order_items',jsonb_build_array('مصر','عاصمة','القاهرة')),'ترتيب العناصر وفق الترتيب الصحيح.'),
 (8,'[اختبار داخلي] اختر كل المدن التي تُعد عواصم لدول عربية.','multiple_select','{}'::jsonb,'اختيار متعدد يسمح بأكثر من إجابة صحيحة.')
),
inserted_questions as (
 insert into public.questions(bank_id,body,explanation,difficulty,points,sort_order,question_type,question_config)
 select b.id,s.body,s.explanation,1,1,s.sort_order,s.question_type,s.question_config
 from question_seed s cross join chosen_bank b
 where not exists(select 1 from public.questions q where q.bank_id=b.id and q.body=s.body)
 returning id,sort_order,question_type
),
option_seed(question_sort,sort_order,body,is_correct) as (
 values
 (1,0,'القاهرة',true),(1,1,'الإسكندرية',false),(1,2,'الجيزة',false),(1,3,'أسوان',false),
 (8,0,'القاهرة',true),(8,1,'الخرطوم',false),(8,2,'الرياض',true),(8,3,'بيروت',true)
),
inserted_options as (
 insert into public.question_options(question_id,body,sort_order)
 select q.id,o.body,o.sort_order
 from inserted_questions q join option_seed o on o.question_sort=q.sort_order
 returning id,question_id,sort_order
),
inserted_mc_key as (
 insert into private.answer_keys(question_id,correct_option_id)
 select q.id,o.id
 from inserted_questions q join inserted_options o on o.question_id=q.id
 join option_seed s on s.question_sort=q.sort_order and s.sort_order=o.sort_order
 where q.question_type='multiple_choice' and s.is_correct
 on conflict(question_id) do update set correct_option_id=excluded.correct_option_id
 returning question_id
),
inserted_specs as (
 insert into private.question_answer_specs(question_id,answer_spec)
 select q.id,
 case q.question_type
  when 'true_false' then jsonb_build_object('correct','true')
  when 'short_answer' then jsonb_build_object('accepted',jsonb_build_array('القاهرة','مدينة القاهرة'))
  when 'essay' then jsonb_build_object('rubric','يُقيّم المعلم وضوح الفكرة وصحة المعلومات وترابط الجمل وسلامة اللغة. الدرجة المقترحة 0 إلى 1.')
  when 'matching' then jsonb_build_object('pairs',jsonb_build_object('الماء','سائل','الهواء','غاز'))
  when 'fill_blank' then jsonb_build_object('accepted_blanks',jsonb_build_array(jsonb_build_array('القاهرة'),jsonb_build_array('النيل')))
  when 'ordering' then jsonb_build_object('correct_order',jsonb_build_array('القاهرة','عاصمة','مصر'))
  when 'multiple_select' then jsonb_build_object('correct_option_ids',(
    select jsonb_agg(o.id::text order by o.sort_order)
    from inserted_options o join option_seed s on s.question_sort=q.sort_order and s.sort_order=o.sort_order and s.is_correct
    where o.question_id=q.id
  ))
  else '{}'::jsonb
 end
 from inserted_questions q
 where q.question_type<>'multiple_choice'
 on conflict(question_id) do update set answer_spec=excluded.answer_spec,updated_at=now()
 returning question_id
),
draft_exam as (
 insert into public.exams(teacher_id,grade_id,subject_id,title,instructions,duration_minutes,max_attempts,status,published_at)
 select a.id,g.id,s.id,
 'اختبار ضمان الجودة – الأنواع الثمانية للأسئلة (مسودة داخلية)',
 'مسودة اختبار داخلية لمراجعة واجهات المعلم والطالب لأنواع الأسئلة الثمانية. غير منشورة ولا تُوزع على الطلاب. لا تُفعّل قبل إكمال اختبار القبول.',
 20,1,'draft',null
 from admin_user a cross join grade g cross join subject s
 where not exists(select 1 from public.exams e where e.title='اختبار ضمان الجودة – الأنواع الثمانية للأسئلة (مسودة داخلية)')
 returning id
),
chosen_exam as (
 select id from draft_exam
 union all
 select id from public.exams where title='اختبار ضمان الجودة – الأنواع الثمانية للأسئلة (مسودة داخلية)'
 limit 1
)
insert into public.exam_questions(exam_id,question_id,points,sort_order)
select e.id,q.id,1,q.sort_order
from chosen_exam e cross join inserted_questions q
where not exists(select 1 from public.exam_questions eq where eq.exam_id=e.id and eq.question_id=q.id);

-- Foundation Arabic assessment for Grade 1 Primary, based on selected skills in the Ministry assessment book.
-- Scope includes classroom manners, family, letter recognition, blending, common words, and body parts.
with seed as (
 select * from (values
(1,'ماذا تفعل قبل دخول الفصل؟',ARRAY['أستأذن وأطرق الباب','أدخل دون استئذان','أصرخ','أدفع الباب بقوة']::text[],0,1,'الاستئذان قبل دخول الفصل من آدابه.','الوحدة الأولى: أسرتي','آداب الفصل','الاستئذان'),
(2,'أين نلقي المهملات؟',ARRAY['في سلة المهملات','على الأرض','في النهر','تحت المقعد']::text[],0,1,'نلقي المهملات في السلة للمحافظة على النظافة.','الوحدة الأولى: أسرتي','آداب الفصل','النظافة'),
(3,'أي سلوك صحيح داخل الفصل؟',ARRAY['أحافظ على نظافة المكان','أمزق الكتب','أزعج زملائي','أكتب على الجدران']::text[],0,1,'المحافظة على نظافة الفصل سلوك صحيح.','الوحدة الأولى: أسرتي','آداب الفصل','السلوك الصحيح'),
(4,'من يساعد الطفل في أسرته؟',ARRAY['أفراد أسرته','الألعاب فقط','الكتب فقط','الأثاث']::text[],0,1,'الأسرة تساعد الطفل وترعاه.','الوحدة الأولى: أسرتي','أميرة وأسرتها السعيدة','الأسرة'),
(5,'ماذا نقول لمن يساعدنا؟',ARRAY['شكرًا','ابتعد','لا أريد','اسكت']::text[],0,1,'نشكر من يقدم لنا المساعدة.','الوحدة الأولى: أسرتي','القيم والتواصل','الشكر'),
(6,'أي عبارة تدل على المحبة؟',ARRAY['أحب أمي وأبي','أؤذي أسرتي','أهمل أخي','أرفض المساعدة']::text[],0,1,'المحبة تظهر في حسن معاملة الأسرة.','الوحدة الأولى: أسرتي','أميرة وأسرتها السعيدة','المحبة'),
(7,'أي كلمة تبدأ بحرف الألف؟',ARRAY['أسد','فصل','جمل','شمس']::text[],0,1,'أسد تبدأ بحرف الألف.','الوحدة الأولى: أسرتي','الحروف','حرف الألف'),
(8,'أي كلمة بها حرف الميم؟',ARRAY['موز','باب','قمر','شمس']::text[],0,1,'موز تحتوي على حرف الميم.','الوحدة الأولى: أسرتي','الحروف','حرف الميم'),
(9,'أي كلمة تبدأ بحرف الباء؟',ARRAY['باب','أسد','قلم','نمر']::text[],0,1,'باب تبدأ بحرف الباء.','الوحدة الأولى: أسرتي','الحروف','حرف الباء'),
(10,'أي كلمة تحتوي على حرف السين؟',ARRAY['سمك','قمر','جمل','موز']::text[],0,1,'سمك تبدأ بحرف السين.','الوحدة الأولى: أسرتي','الحروف','حرف السين'),
(11,'أي كلمة تبدأ بحرف الكاف؟',ARRAY['كتاب','باب','أسد','نمر']::text[],0,1,'كتاب تبدأ بحرف الكاف.','الوحدة الأولى: أسرتي','الحروف','حرف الكاف'),
(12,'أي كلمة تحتوي على حرف القاف؟',ARRAY['قمر','موز','جمل','بيت']::text[],0,1,'قمر تبدأ بحرف القاف.','الوحدة الأولى: أسرتي','الحروف','حرف القاف'),
(13,'أي كلمة تبدأ بحرف الياء؟',ARRAY['يد','باب','قلم','نمر']::text[],0,1,'يد تبدأ بحرف الياء.','الوحدة الثالثة: أجزاء جسمي','الحروف','حرف الياء'),
(14,'أي كلمة تبدأ بحرف الهاء؟',ARRAY['هرم','سمك','باب','قمر']::text[],0,1,'هرم تبدأ بحرف الهاء.','الوحدة الأولى: أسرتي','الحروف','حرف الهاء'),
(15,'أي كلمة بها حرف الشين؟',ARRAY['شمس','قمر','موز','باب']::text[],0,1,'شمس تبدأ بحرف الشين.','الوحدة الأولى: أسرتي','الحروف','حرف الشين'),
(16,'ادمج الحروف (م + س + ج + د) لتكوين كلمة.',ARRAY['مسجد','مجدس','جسم','مدرس']::text[],0,2,'الحروف تكوّن كلمة مسجد.','الوحدة الأولى: أسرتي','دمج الحروف','تكوين الكلمات'),
(17,'ادمج الحروف (ن + م + ر) لتكوين كلمة.',ARRAY['نمر','مرن','نرم','رمن']::text[],0,2,'الحروف تكوّن كلمة نمر.','الوحدة الأولى: أسرتي','دمج الحروف','تكوين الكلمات'),
(18,'ادمج الحروف (س + م + ك) لتكوين كلمة.',ARRAY['سمك','مكس','كسم','سكم']::text[],0,2,'الحروف تكوّن كلمة سمك.','الوحدة الثانية: حيواناتي','دمج الحروف','تكوين الكلمات'),
(19,'ادمج الحروف (م + ك + ت + ب) لتكوين كلمة.',ARRAY['مكتب','مكبت','كتبم','بكمت']::text[],0,2,'الحروف تكوّن كلمة مكتب.','الوحدة الأولى: أسرتي','دمج الحروف','تكوين الكلمات'),
(20,'ادمج الحروف (ج + ن + د + ي) لتكوين كلمة.',ARRAY['جندي','جند','دجني','نجد']::text[],0,2,'الحروف تكوّن كلمة جندي.','الوحدة الأولى: أسرتي','دمج الحروف','تكوين الكلمات'),
(21,'أكمل الجملة: ... بيت جميل.',ARRAY['هذا','هذه','هؤلاء','تلك']::text[],0,1,'هذا للمفرد المذكر.','الوحدة الثالثة: أجزاء جسمي','الكلمات الشائعة','هذا'),
(22,'أكمل الجملة: ... بنت.',ARRAY['هذه','هذا','ذلك','هؤلاء']::text[],0,1,'هذه للمفرد المؤنث.','الوحدة الثالثة: أجزاء جسمي','الكلمات الشائعة','هذه'),
(23,'أكمل: ... أبي: أحبك.',ARRAY['قال','قالت','هذا','هذه']::text[],0,1,'قال تناسب أبي.','الوحدة الثالثة: أجزاء جسمي','الكلمات الشائعة','قال'),
(24,'أكمل: ... أمي: أحبك.',ARRAY['قالت','قال','هذا','هذه']::text[],0,1,'قالت تناسب أمي.','الوحدة الثالثة: أجزاء جسمي','الكلمات الشائعة','قالت'),
(25,'ما العضو الذي نرى به؟',ARRAY['العين','الأذن','اليد','القدم']::text[],0,1,'نرى بالعين.','الوحدة الثالثة: أجزاء جسمي','أحب جسمي','حاسة البصر'),
(26,'ما العضو الذي نسمع به؟',ARRAY['الأذن','العين','الأنف','القدم']::text[],0,1,'نسمع بالأذن.','الوحدة الثالثة: أجزاء جسمي','أحب جسمي','حاسة السمع'),
(27,'ماذا تعني كلمة «أبصر»؟',ARRAY['أرى','أسمع','أمشي','ألمس']::text[],0,1,'أبصر تعني أرى.','الوحدة الثالثة: أجزاء جسمي','أحب جسمي','المفردات'),
(28,'رتب الكلمات لتكوين جملة: (بالكرة – أمير – لعب).',ARRAY['لعب أمير بالكرة','أمير بالكرة لعب','بالكرة لعب أمير','لعب بالكرة أمير']::text[],0,2,'الترتيب الصحيح: لعب أمير بالكرة.','الوحدة الثالثة: أجزاء جسمي','مراجعة','ترتيب الكلمات'),
(29,'أي كلمة تحتوي على حرف الياء؟',ARRAY['سيف','قمر','باب','نمر']::text[],0,1,'سيف تحتوي على حرف الياء.','الوحدة الثالثة: أجزاء جسمي','الحروف','حرف الياء'),
(30,'أي كلمة تبدأ بحرف القاف؟',ARRAY['قرد','شمس','موز','بيت']::text[],0,1,'قرد تبدأ بحرف القاف.','الوحدة الثانية: حيواناتي','الحروف','حرف القاف')
 ) as v(sort_order,body,options,correct_index,difficulty,explanation,source_page,unit,lesson)
 where not exists(select 1 from public.exams where title='اختبار تأسيسي منهجي – اللغة العربية – الصف الأول الابتدائي – الفصل الأول 2026/2027 (30 سؤال)')
),
teacher as (
 select coalesce((select teacher_id from public.exams where teacher_id is not null order by created_at desc limit 1),
 (select id from public.profiles where role::text='admin' limit 1),
 (select id from public.profiles where role::text='teacher' limit 1)) as teacher_id
),
grade as (select id from public.grades where name='الصف الأول الابتدائي' limit 1),
subject as (select id from public.subjects where name='اللغة العربية' limit 1),
bank as (
 insert into public.question_banks(teacher_id,grade_id,subject_id,title)
 select t.teacher_id,g.id,s.id,'بنك تأسيسي – الصف الأول الابتدائي – اللغة العربية – الفصل الأول'
 from teacher t cross join grade g cross join subject s
 where t.teacher_id is not null and exists(select 1 from seed) returning id
),
inserted_questions as (
 insert into public.questions(bank_id,body,explanation,difficulty,points,sort_order,question_type,question_config)
 select b.id,seed.body,seed.explanation,seed.difficulty,1,seed.sort_order,'multiple_choice',
 jsonb_build_object('provenance',jsonb_build_object('source_title','وزارة التربية والتعليم – كتاب الأداءات والتقييمات، اللغة العربية، الصف الأول الابتدائي، الفصل الأول 2026/2027','source_url','https://elearnningcontent.blob.core.windows.net/elearnningcontent/2026_2027/Primary/Primary1/Term1/Book_of_Performance_and_Evaluations/Arabic_prim1_t1_Assmt.pdf','source_page',seed.source_page,'unit',seed.unit,'lesson',seed.lesson))
 from seed cross join bank b returning id,sort_order
),
inserted_options as (
 insert into public.question_options(question_id,body,sort_order)
 select q.id,opt.body,(opt.ordinality-1)::integer from inserted_questions q
 join seed on seed.sort_order=q.sort_order
 cross join lateral unnest(seed.options) with ordinality as opt(body,ordinality)
 returning id,question_id,sort_order
),
inserted_keys as (
 insert into private.answer_keys(question_id,correct_option_id)
 select q.id,o.id from inserted_questions q join seed on seed.sort_order=q.sort_order
 join inserted_options o on o.question_id=q.id and o.sort_order=seed.correct_index returning question_id
),
new_exam as (
 insert into public.exams(teacher_id,grade_id,subject_id,title,instructions,duration_minutes,max_attempts,status,published_at)
 select t.teacher_id,g.id,s.id,'اختبار تأسيسي منهجي – اللغة العربية – الصف الأول الابتدائي – الفصل الأول 2026/2027 (30 سؤال)','اختبار تأسيسي أصلي مناسب للصف الأول الابتدائي، يغطي آداب الفصل والأسرة والتعرف على الحروف ودمجها والكلمات الشائعة وأجزاء الجسم. يعتمد على مهارات مختارة من كتاب الأداءات والتقييمات للفصل الأول، ولا يمثل كامل المنهج.',30,2,'published',now()
 from teacher t cross join grade g cross join subject s
 where t.teacher_id is not null and exists(select 1 from seed) returning id
)
insert into public.exam_questions(exam_id,question_id,points,sort_order)
select e.id,q.id,1,q.sort_order from new_exam e cross join inserted_questions q;

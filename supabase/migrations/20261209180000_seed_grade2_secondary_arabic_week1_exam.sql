-- Original Grade 2 Secondary Arabic practice questions aligned to the Ministry Week 1 assessment.
-- Scope: Mu'allaqat literature, rhetorical antithesis, present-tense mood, and functional writing.
with seed as (
 select * from (values
(1,'ما الغرض الشعري في بيتي عنترة اللذين يفتخر فيهما بفروسيته؟',ARRAY['الفخر بالشجاعة والفروسية','الغزل العفيف','وصف جمال الخيل','الحكمة']::text[],0,1,'البيتان يبرزان الشجاعة والفروسية.','الأدب','المعلقات','عنترة بن شداد'),
(2,'ما الغرض في أبيات امرئ القيس التي يصف فيها الليل الطويل؟',ARRAY['وصف الليل والشكوى من الهموم','المدح','الهجاء','الفخر بالقبيلة']::text[],0,1,'الأبيات تصف الليل وما يصاحبه من هموم.','الأدب','المعلقات','امرؤ القيس'),
(3,'ما الغرض الذي يظهر في أبيات زهير بن أبي سلمى عن المعروف؟',ARRAY['الحكمة ونتاج التجربة','الغزل','وصف الخيل','الرثاء']::text[],0,1,'أبيات زهير تحمل حكمة وتجربة.','الأدب','المعلقات','زهير بن أبي سلمى'),
(4,'ما الفكرة التي يعبر عنها طرفة بن العبد عند تأمله الموت وفناء الحياة؟',ARRAY['التأمل في حقيقة الموت وقصر الحياة','الفخر بالمال','وصف المطر','الغزل العفيف']::text[],0,2,'الأبيات تتأمل الموت ونفاد العمر.','الأدب','المعلقات','طرفة بن العبد'),
(5,'إلى أي عصر تنتمي المعلقات؟',ARRAY['العصر الجاهلي','صدر الإسلام','العصر العباسي','العصر الحديث']::text[],0,1,'المعلقات من أشهر شعر العصر الجاهلي.','الأدب','المعلقات','العصر الأدبي'),
(6,'ما المحسن البديعي الذي يجمع بين لفظين متضادين؟',ARRAY['الطباق','الجناس','السجع','التورية']::text[],0,1,'الطباق يجمع بين المعنى وضده.','البلاغة','المحسنات البديعية','الطباق'),
(7,'ما المقصود بالمقابلة؟',ARRAY['ذكر معنيين أو أكثر ثم ما يقابلها على الترتيب','تشابه لفظين في النطق','اتفاق أواخر الجمل','تشبيه شيء بشيء']::text[],0,2,'المقابلة تجمع عدة معانٍ ثم أضدادها بالترتيب.','البلاغة','المحسنات البديعية','المقابلة'),
(8,'في قوله تعالى «فليضحكوا قليلًا وليبكوا كثيرًا»، المحسن الأبرز هو...',ARRAY['الطباق بين يضحكوا ويبكوا','الجناس','السجع','التورية']::text[],0,1,'ضحكوا ويبكوا معنيان متضادان.','البلاغة','المحسنات البديعية','الطباق'),
(9,'في «باسط خير بيمينه وقابض شر بشماله» تظهر...',ARRAY['مقابلة بين عدة معانٍ وأضدادها','جناس تام','سجع','تشبيه بليغ']::text[],0,2,'باسط/قابض وخير/شر أزواج متقابلة.','البلاغة','المحسنات البديعية','المقابلة'),
(10,'في «خلقوا وما خلقوا لمكرمة»، المحسن هو...',ARRAY['طباق السلب','طباق الإيجاب','جناس تام','سجع']::text[],0,2,'الإثبات والنفي في اللفظ نفسه يمثلان طباق السلب.','البلاغة','المحسنات البديعية','طباق السلب'),
(11,'ما علامة رفع الفعل المضارع الصحيح الآخر إذا لم يسبقه ناصب أو جازم؟',ARRAY['الضمة الظاهرة','الفتحة','السكون','حذف النون']::text[],0,1,'يرفع المضارع الصحيح الآخر بالضمة الظاهرة.','النحو','إعراب الفعل المضارع','الرفع'),
(12,'ما علامة رفع الأفعال الخمسة؟',ARRAY['ثبوت النون','حذف النون','الضمة المقدرة','السكون']::text[],0,1,'ترفع الأفعال الخمسة بثبوت النون.','النحو','إعراب الفعل المضارع','الأفعال الخمسة'),
(13,'كيف يرفع الفعل المضارع المعتل الآخر بالألف؟',ARRAY['بضمة مقدرة','بضمة ظاهرة','بحذف النون','بالسكون']::text[],0,2,'تقدر الضمة على الألف للتعذر.','النحو','إعراب الفعل المضارع','العلامة المقدرة'),
(14,'في «المجتهدون يحققون النجاح»، علامة رفع «يحققون» هي...',ARRAY['ثبوت النون','الضمة الظاهرة','الواو','حذف حرف العلة']::text[],0,2,'يحققون من الأفعال الخمسة ويرفع بثبوت النون.','النحو','إعراب الفعل المضارع','تطبيق'),
(15,'في «نحن نسعى لرفعة وطننا»، علامة رفع «نسعى» هي...',ARRAY['الضمة المقدرة','الضمة الظاهرة','ثبوت النون','السكون']::text[],0,2,'نسعى فعل مضارع معتل بالألف مرفوع بضمة مقدرة.','النحو','إعراب الفعل المضارع','تطبيق'),
(16,'ما علامة نصب الفعل المضارع الصحيح الآخر بعد «لن»؟',ARRAY['الفتحة','الضمة','السكون','حذف النون']::text[],0,1,'ينصب المضارع الصحيح الآخر بالفتحة بعد لن.','النحو','إعراب الفعل المضارع','النصب'),
(17,'ما علامة جزم الفعل المضارع الصحيح الآخر بعد «لم»؟',ARRAY['السكون','الفتحة','الضمة','ثبوت النون']::text[],0,1,'يجزم المضارع الصحيح الآخر بالسكون بعد لم.','النحو','إعراب الفعل المضارع','الجزم'),
(18,'في «إن العاقل ليحترم آراء الآخرين»، اللام في «ليحترم» هي...',ARRAY['لام التوكيد','لام التعليل','لام الأمر','لام الجحود']::text[],0,2,'اللام هنا لام التوكيد والفعل بعدها مرفوع.','النحو','إعراب الفعل المضارع','لام التوكيد'),
(19,'ما العنصر الذي يجب أن تتضمنه بطاقة الدعوة الرسمية؟',ARRAY['المناسبة والزمان والمكان والمدعو والداعي','اسم المدعو فقط','صورة دون بيانات','عبارة غير مفهومة']::text[],0,1,'تتضمن الدعوة بيانات المناسبة والزمان والمكان والمدعو والداعي.','التعبير الوظيفي','الدعوة','عناصر الدعوة'),
(20,'أي تعليق يناسب حملة طلابية لتنظيف الشارع؟',ARRAY['عمل رائع يحافظ على جمال حيّنا، فلنشارك جميعًا','لا فائدة من النظافة','اتركوا الشارع كما هو','لا أحب المشاركة']::text[],0,1,'التعليق يشيد بالسلوك ويشجع الآخرين.','التعبير الوظيفي','التعليق','صياغة التعليق')
 ) as v(sort_order,body,options,correct_index,difficulty,explanation,source_page,unit,lesson)
 where not exists(select 1 from public.exams where title='اختبار منهجي تدريبي – اللغة العربية – الصف الثاني الثانوي – الأدب والبلاغة والنحو والتعبير – الأسبوع الأول 2026/2027 (20 سؤال)')
),
teacher as (
 select coalesce((select teacher_id from public.exams where teacher_id is not null order by created_at desc limit 1),
 (select id from public.profiles where role::text='admin' limit 1),
 (select id from public.profiles where role::text='teacher' limit 1)) as teacher_id
),
grade as (select id from public.grades where name='الصف الثاني الثانوي' limit 1),
subject as (select id from public.subjects where name='اللغة العربية' limit 1),
bank as (
 insert into public.question_banks(teacher_id,grade_id,subject_id,title)
 select t.teacher_id,g.id,s.id,'بنك منهجي – الصف الثاني الثانوي – اللغة العربية – الأسبوع الأول'
 from teacher t cross join grade g cross join subject s
 where t.teacher_id is not null and exists(select 1 from seed) returning id
),
inserted_questions as (
 insert into public.questions(bank_id,body,explanation,difficulty,points,sort_order,question_type,question_config)
 select b.id,seed.body,seed.explanation,seed.difficulty,1,seed.sort_order,'multiple_choice',
 jsonb_build_object('provenance',jsonb_build_object('source_title','وزارة التربية والتعليم – إدارات وتقييمات اللغة العربية، الصف الثاني الثانوي، الأسبوع الأول، 2026/2027','source_url','https://elearnningcontent.blob.core.windows.net/elearnningcontent/2026_2027/Secondry/Secondry2/Term1/ClassrHomeAssessmentsTest/Arabic_Sec2_TR1_C_W1.pdf','source_page',seed.source_page,'unit',seed.unit,'lesson',seed.lesson))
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
 select t.teacher_id,g.id,s.id,'اختبار منهجي تدريبي – اللغة العربية – الصف الثاني الثانوي – الأدب والبلاغة والنحو والتعبير – الأسبوع الأول 2026/2027 (20 سؤال)','اختبار تدريبي أصلي مبني على تقييم الأسبوع الأول: المعلقات، الطباق والمقابلة، إعراب المضارع رفعًا ونصبًا وجزمًا، والتعبير الوظيفي (التعليق والدعوة). لا يمثل كامل منهج الفصل.',30,2,'published',now()
 from teacher t cross join grade g cross join subject s
 where t.teacher_id is not null and exists(select 1 from seed) returning id
)
insert into public.exam_questions(exam_id,question_id,points,sort_order)
select e.id,q.id,1,q.sort_order from new_exam e cross join inserted_questions q;

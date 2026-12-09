insert into public.institution_courses
(university_id,faculty_id,academic_year,semester,course_name,course_type,source_url,source_title,source_status,active)
select '88ceba23-bb0a-4265-9e17-6cbc381ee604'::uuid,
       'b105f933-f414-4c84-ab2c-01644e7e635b'::uuid,1,x.semester,x.course_name,x.course_type,
       'https://fphe.bu.edu.eg/images/dlel_taleb.pdf',
       'دليل الطالب والخطة التفصيلية للمقررات – جامعة بنها 2023/2024',
       'official_catalog',true
from (values
(1,'أصول التربية الرياضية','theoretical'),
(1,'الحركة الكشفية والمعسكرات','theoretical'),
(1,'الصحة الشخصية للرياضي','theoretical'),
(1,'الألعاب الصغيرة والألعاب التمهيدية','mixed'),
(1,'اللغة العربية','theoretical'),
(1,'الكرة الطائرة 1','practical'),
(1,'كرة القدم 1','practical'),
(1,'رياضات المضرب – تنس الطاولة','practical'),
(1,'المنازلات – ملاكمة 1 وجودو 1 وكاراتيه 1','practical'),
(1,'مسابقات الميدان والمضمار – العدو والتتابعات والوثب الطويل ودفع الجلة','practical'),
(1,'الرياضات المائية – سباحة 1','practical'),
(1,'التمرينات 1','practical'),
(1,'الجمباز الفني 1 – التمرينات الأرضية','practical'),
(2,'المدخل في الإدارة الرياضية','theoretical'),
(2,'التربية الحركية','theoretical'),
(2,'التشريح الوصفي والوظيفي في المجال الرياضي','theoretical'),
(2,'المدخل في الترويح الرياضي','theoretical'),
(2,'اللغة الإنجليزية','theoretical'),
(2,'كرة اليد 1','practical'),
(2,'كرة السلة 1','practical'),
(2,'رياضات المضرب – هوكي','practical'),
(2,'المنازلات – مصارعة 1 ومبارزة 1 ورفع أثقال 1','practical'),
(2,'مسابقات الميدان والمضمار – الحواجز والوثب الثلاثي وقذف القرص','practical'),
(2,'الرياضات المائية – سباحة 3','practical'),
(2,'التمرينات 2','practical'),
(2,'الجهاز الفني 2 – طاولة القفز','practical')
) as x(semester,course_name,course_type)
where not exists (
  select 1 from public.institution_courses c
  where c.university_id='88ceba23-bb0a-4265-9e17-6cbc381ee604'::uuid
    and c.faculty_id='b105f933-f414-4c84-ab2c-01644e7e635b'::uuid
    and c.academic_year=1 and c.semester=x.semester and c.course_name=x.course_name
);

insert into public.institution_courses
(university_id,faculty_id,academic_year,semester,course_name,course_type,source_url,source_title,source_status,active)
select '14e527f4-0e85-4830-9885-c92252df1c45'::uuid,
       '6a449378-bded-4f87-956d-29703ad5d7c4'::uuid,1,null,x.course_name,x.course_type,
       x.source_url,
       'المناهج الإلكترونية - الفرقة الأولى - كلية علوم الرياضة جامعة بني سويف',
       'official_catalog',true
from (values
 ('الكرة الطائرة','practical','https://sport.bsu.edu.eg/Content.aspx?cat_id=13&section_id=11564'),
 ('التشريح الوظيفي','theoretical','https://sport.bsu.edu.eg/Content.aspx?cat_id=13&section_id=11627'),
 ('رياضات مائية','practical','https://sport.bsu.edu.eg/Content.aspx?cat_id=13&section_id=11628'),
 ('مصارعة','practical','https://sport.bsu.edu.eg/Content.aspx?cat_id=13&section_id=11638'),
 ('مدخل علوم الحركة','theoretical','https://sport.bsu.edu.eg/Content.aspx?cat_id=13&section_id=11643'),
 ('طرق تدريس التربية الرياضية','theoretical','https://sport.bsu.edu.eg/Content.aspx?cat_id=13&section_id=11650'),
 ('كرة السلة','practical','https://sport.bsu.edu.eg/Content.aspx?cat_id=13&section_id=11658'),
 ('حقوق الإنسان','theoretical','https://sport.bsu.edu.eg/Content.aspx?cat_id=13&section_id=11722')
) as x(course_name,course_type,source_url)
where not exists (
  select 1 from public.institution_courses c
  where c.university_id='14e527f4-0e85-4830-9885-c92252df1c45'::uuid
    and c.faculty_id='6a449378-bded-4f87-956d-29703ad5d7c4'::uuid
    and c.academic_year=1 and c.semester is not distinct from null and c.course_name=x.course_name
);

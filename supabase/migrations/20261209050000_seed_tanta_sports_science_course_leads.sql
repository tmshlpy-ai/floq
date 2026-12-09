-- Official Tanta University Sports Sciences summer-course leads.
-- Historical summer offerings from 2024/2025; inactive pending 2026/2027 reconciliation.
insert into public.institution_faculties
  (university_id, faculty_name, branch, active, verification_status, source_url)
select u.id, 'كلية علوم الرياضة', 'الساعات المعتمدة', true, 'official_source', 'https://phy.tanta.edu.eg/'
from public.universities_directory u
where u.university = 'جامعة طنطا'
  and not exists (select 1 from public.institution_faculties f where f.university_id=u.id and f.faculty_name='كلية علوم الرياضة' and f.branch='الساعات المعتمدة');

with target as (
  select u.id university_id, f.id faculty_id
  from public.universities_directory u join public.institution_faculties f on f.university_id=u.id
  where u.university='جامعة طنطا' and f.faculty_name='كلية علوم الرياضة' and f.branch='الساعات المعتمدة'
),
course_leads(academic_year,semester,course_name,course_type) as (values
(1,3,'مناهج التربية الرياضية','theoretical'),
(1,3,'مبادئ فسيولوجيا الرياضة','theoretical'),
(1,3,'علم الحركة في المجال الرياضي','theoretical'),
(1,3,'تمرينات (1)','practical'),
(1,3,'سباحة (1)','practical'),
(1,3,'جمباز فني (1)','practical'),
(1,3,'كاراتيه','practical'),
(1,3,'تنس أرضي وتنس طاولة','practical'),
(1,3,'مسابقات الميدان والمضمار (1)','practical'),
(1,3,'مسابقات الميدان والمضمار (2)','practical'),
(1,3,'تعبير حركي (1) – بنات','practical'),
(1,3,'كرة قدم – بنين','practical'),
(1,3,'مصارعة','practical'),
(2,3,'الإصابات والإسعافات الأولية','theoretical'),
(2,3,'الميكانيكا الحيوية','theoretical'),
(2,3,'جمباز فني (2)','practical'),
(2,3,'سباحة (2)','practical'),
(2,3,'تمرينات وعروض رياضية','practical'),
(2,3,'مدخل الإدارة الرياضية','theoretical'),
(3,3,'اللغة الإنجليزية','theoretical'),
(3,3,'البرامج الترويحية (1)','theoretical'),
(3,3,'المهرجانات الترويحية (1)','practical'),
(3,3,'تطبيقات عملية في مجال التخصص (1) و(2)','practical'),
(3,3,'التدريب الميداني','practical')
)
insert into public.institution_courses
(university_id,faculty_id,academic_year,semester,course_name,course_type,source_url,source_title,source_status,active)
select t.university_id,t.faculty_id,c.academic_year,c.semester,c.course_name,c.course_type,
'https://phy.tanta.edu.eg/News_Details.aspx?id=94112',
'مقررات الفصل الصيفي 2024/2025 – إعلان رسمي لكلية علوم الرياضة بجامعة طنطا',
'needs_review',false
from target t cross join course_leads c
where not exists(select 1 from public.institution_courses old where old.university_id=t.university_id and old.academic_year=c.academic_year and old.semester=c.semester and old.course_name=c.course_name);

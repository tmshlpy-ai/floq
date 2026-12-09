-- Add Assiut University first-year semester-two courses from its official college bylaws.
-- Kept inactive and pending review because the public PDF does not expose a clear current revision date.
update public.institution_faculties f
set source_url='https://b.aun.edu.eg/physical_education/',
    verification_status='official_source'
from public.universities_directory u
where f.university_id=u.id
  and u.university='جامعة أسيوط'
  and f.faculty_name='كلية علوم الرياضة';

with source_rows(semester,course_code,course_name,course_type) as (
 values
 (2,'120','فسيولوجيا الإنسان','theoretical'),
 (2,'121 ن','الإحصاء التطبيقي','theoretical'),
 (2,'122 ت','مبادئ علم الحركة','theoretical'),
 (2,'123 هـ','مبادئ التدريس','theoretical'),
 (2,'124 ن','مدخل علم النفس الرياضي','theoretical'),
 (2,'125 هـ','أساسيات الكرة الطائرة','practical'),
 (2,'126 ت','أساسيات المصارعة (بنين)','practical'),
 (2,'127 د','أساسيات الجمباز الإيقاعي (بنات)','practical'),
 (2,'128 د','أساسيات السباحة','practical'),
 (2,'129 هـ','أساسيات ألعاب المضرب (اسكواش / تنس / تنس طاولة)','practical')
)
insert into public.institution_courses(
 university_id,faculty_id,academic_year,semester,course_name,course_code,course_type,
 source_url,source_title,source_status,active
)
select u.id,f.id,1,s.semester,s.course_name,s.course_code,s.course_type,
 'https://b.aun.edu.eg/physical_education/sites/default/files/pdf/firesst.pdf',
 'جامعة أسيوط – اللائحة الداخلية لكلية التربية الرياضية – خطة الفرقة الأولى الفصل الدراسي الثاني (مادة 18)',
 'needs_review',false
from public.universities_directory u
join public.institution_faculties f on f.university_id=u.id and f.faculty_name='كلية علوم الرياضة'
cross join source_rows s
where u.university='جامعة أسيوط'
and not exists(
 select 1 from public.institution_courses c
 where c.university_id=u.id and c.academic_year=1 and c.semester=s.semester
 and c.course_code=s.course_code
);

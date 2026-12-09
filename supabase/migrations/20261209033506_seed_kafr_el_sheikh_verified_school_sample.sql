insert into public.school_directory
(governorate,educational_directorate,school_name,school_type,education_track,source_url,active,verified)
values
('كفر الشيخ','الرياض','6 أكتوبر الابتدائي','government','general','https://kfsedu.gov.eg/schools/1937',true,true),
('كفر الشيخ','الرياض','6 أكتوبر الإعدادي','government','general','https://kfsedu.gov.eg/schools/1938',true,true),
('كفر الشيخ','سيدي سالم','6 أكتوبر الابتدائية','government','general','https://kfsedu.gov.eg/schools/49',true,true),
('كفر الشيخ','شرق كفر الشيخ','أبو تمادة الجديدة الابتدائية','government','general','https://kfsedu.gov.eg/schools/435',true,true),
('كفر الشيخ','الرياض','أبو زهرة الإعدادي','government','general','https://kfsedu.gov.eg/schools/2064',true,true),
('كفر الشيخ','الرياض','أبو شبانة الابتدائي','government','general','https://kfsedu.gov.eg/schools/2066',true,true),
('كفر الشيخ','الرياض','أبو غلاب الابتدائي','government','general','https://kfsedu.gov.eg/schools/2067',true,true),
('كفر الشيخ','الرياض','أبو مصطفى الإعدادي القديمة','government','general','https://kfsedu.gov.eg/schools/2069',true,true),
('كفر الشيخ','الرياض','أبو مصطفى الابتدائي','government','general','https://kfsedu.gov.eg/schools/2068',true,true),
('كفر الشيخ','الرياض','أبو مصطفى الثانوي العام','government','general','https://kfsedu.gov.eg/schools/2070',true,true),
('كفر الشيخ','الرياض','أبو مصطفى الإعدادي الجديدة','government','general','https://kfsedu.gov.eg/schools/2071',true,true)
on conflict (governorate,educational_directorate,school_name,school_type)
do update set source_url=excluded.source_url,active=true,verified=true;

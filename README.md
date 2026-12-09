# FLOQ + SMART TEST

مستودع يضم تطبيقين تعليميين مستقلين، مع إبقاء مسارات النشر وقواعد البيانات منفصلة حسب وظيفة كل تطبيق.

## FLOQ | فلوك
- الصفحة العامة: https://tmshlpy-ai.github.io/floq/
- بوابة الطالب: https://tmshlpy-ai.github.io/floq/student/
- بوابة المعلم: https://tmshlpy-ai.github.io/floq/teacher/
- بوابة الإدارة: https://tmshlpy-ai.github.io/floq/admin/
- مسار ولي الأمر: https://tmshlpy-ai.github.io/floq/parent/

يستخدم FLOQ قاعدة البيانات المخصصة له `oeurmdrvohdnhmsemgll`، مع بوابات مستقلة للطالب والمعلم والإدارة وولي الأمر.

## SMART TEST | اختبر بذكاء
- الصفحة العامة: https://tmshlpy-ai.github.io/floq/smart-test/
- بوابة الطالب: https://tmshlpy-ai.github.io/floq/smart-test/student/
- بوابة المعلم: https://tmshlpy-ai.github.io/floq/smart-test/teacher/
- لوحة الإدارة: https://tmshlpy-ai.github.io/floq/smart-test/admin/

نسخة SMART TEST الموحدة تحتفظ بواجهة وتجربة مستقلة، وتستخدم قاعدة FLOQ التشغيلية. قاعدة SMART TEST القديمة `pgaxtparyylxouvieyci` محفوظة دون تعديل؛ حساباتها المجهولة ومحاولاتها التاريخية لم تُنقل تلقائيًا لأن ذلك يحتاج ربط هوية آمنًا.

## النشر والاختبارات
- GitHub Actions يبني التطبيقين ويشغّل فحوص TypeScript والوحدات وPlaywright ويفحص مسارات التصدير قبل نشر Pages.
- لا تُعلن اختبارات الأجهزة الحقيقية أو قارئات الشاشة أو وصول البريد الفعلي مكتملة لمجرد نجاح CI.
- الخدمات المستخدمة مجانية ضمن حدود الخطط المجانية؛ لا توجد ترقية مدفوعة أو نطاق مدفوع ضمن هذا الإعداد.

## الفروع
- `main`: منسّق النشر المشترك ونسخة SMART TEST الموحدة.
- `floq-live`: نسخة FLOQ المستقلة المنشورة على المسار الأصلي.
- `floq-original-backup-2026-12-09`: نسخة مرجعية محفوظة من FLOQ قبل تحسينات مسار النشر.
- `backup/floq-before-smart-test-migration-2026-12-09`: نسخة احتياطية إضافية قبل دمج SMART TEST.

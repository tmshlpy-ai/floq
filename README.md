# SMART TEST | اختبر بذكاء

منصة تعليمية عربية مجانية للطلاب والمعلمين في المراحل الابتدائية والإعدادية والثانوية.

## روابط المنصة
- الموقع: https://smart-test-unified.vercel.app/
- بوابة الطالب: https://smart-test-unified.vercel.app/student/
- بوابة المعلم: https://smart-test-unified.vercel.app/teacher/
- بوابة الإدارة: https://smart-test-unified.vercel.app/admin/

## ما يعمل حاليًا
- واجهة عربية RTL متجاوبة، مع صفحة 404 وصفحة خطأ عامة باللغة العربية.
- حسابات الطلاب عبر Supabase Auth وملف دراسي محفوظ سحابيًا، مع استعادة كلمة المرور عبر البريد.
- الانضمام إلى الفصول باستخدام أكواد المعلمين.
- عرض الاختبارات المنشورة المناسبة للصف أو الفصل.
- حفظ إجابات الطالب في قاعدة البيانات أثناء الاختبار.
- مؤقت مرئي للاختبارات محددة المدة، مع تسليم تلقائي عند انتهاء الوقت.
- استكمال المحاولات المفتوحة بعد تحديث الصفحة أو انقطاع الاتصال، مع استعادة الإجابات والوقت المتبقي.
- تحقق من انتهاء الوقت على الخادم ومنع تعديل الإجابات بعد الموعد المحدد.
- بوابة معلم منفصلة للحسابات التي تم تفعيل دور المعلم لها.
- إنشاء الفصول وأكواد الانضمام.
- إنشاء اختبارات اختيار من متعدد متعددة الأسئلة، بأربعة اختيارات لكل سؤال، وتحديد الإجابة الصحيحة ونشر الاختبار.
- متابعة محاولات الطلاب ودرجاتهم.
- إنشاء بنوك أسئلة خاصة بالمعلم وإعادة استخدام الأسئلة في اختبارات جديدة.
- إضافة أسئلة من بنك محفوظ إلى اختبار موجود بشرط ألا تكون أي محاولة قد بدأت.
- قفل تركيب الاختبار بعد بدء أول محاولة، مع تحقق مماثل في سياسات قاعدة البيانات.
- إرفاق صور JPG/PNG/WebP أو ملفات PDF بالأسئلة، وعرضها للطالب عبر روابط موقعة مؤقتة من مخزن خاص.
- بوابة إدارة محمية لإدارة حسابات المستخدمين وتفعيل المعلمين بعد تعيين أول مدير، مع عرض سجل آخر 50 عملية إدارية.
- استعادة كلمة المرور من بوابات الطالب والمعلم والإدارة عبر صفحة موحدة على `/reset-password/`.
- صفحات الحساب والإدارة لا تُدرج في sitemap وتطلب من محركات البحث عدم فهرستها.
- تصدير نتائج الطلاب إلى CSV مع دعم النص العربي UTF-8.
- تقارير أداء للمعلم تعرض عدد المحاولات والتسليمات والطلاب ومتوسط النتائج حسب الاختبار، وتحليل نسبة الإجابات الصحيحة لكل سؤال دون كشف مفتاح الإجابة.

## كلمات المرور والمصادقة
- تُدار كلمات المرور بواسطة Supabase Auth، الذي يخزنها كقيم مشتقة مشفّرة (bcrypt hashes)؛ لا يخزن التطبيق كلمات المرور كنص عادي ولا يحتاج جدولًا مخصصًا لها.
- تم فحص قاعدة المصادقة الحية: الحساب الموجود لديه قيمة كلمة مرور مشتقة محفوظة. لا تُقرأ هذه القيمة أو تُعرض، ولا يمكن استرجاع كلمة المرور الأصلية منها؛ تغييرها يتم عبر تدفق إعادة التعيين.
- حماية كلمات المرور المسرّبة عبر HaveIBeenPwned ميزة غير متاحة في خطة Supabase Free؛ لا نرقّي الخطة ولا نضيف أي تكلفة. يمكن ضبط الحد الأدنى للطول ومتطلبات قوة كلمة المرور من إعدادات Auth المتاحة في الخطة المجانية.
- يجب اختبار رسائل تأكيد البريد واستعادة كلمة المرور فعليًا قبل الإطلاق.

## إعداد روابط تأكيد البريد واستعادة كلمة المرور
في Supabase Dashboard افتح Authentication → URL Configuration:
- Site URL: `https://smart-test-unified.vercel.app/`
- أضف Redirect URL: `https://smart-test-unified.vercel.app/student/`
- أضف Redirect URL: `https://smart-test-unified.vercel.app/reset-password/`

هذه الإعدادات مطلوبة لتأكيد البريد واستعادة كلمة المرور على GitHub Pages.

## تشغيل محلي
```bash
npm install
npm run dev
```

## البنية والأمان
- Next.js وTypeScript.
- Supabase Auth وPostgreSQL.
- جميع جداول public محمية بسياسات RLS.
- مفاتيح الإجابات محفوظة في schema غير مكشوف للطلاب.
- لا يوجد مفتاح service-role في كود المتصفح.
- تفاصيل إعداد قاعدة البيانات في `docs/SUPABASE_SETUP.md`.
- نتائج فحوص الجودة والأمان في `docs/QA.md`.
- إعدادات الظهور في محركات البحث في `docs/SEO.md`.

## حدود النسخة الحالية
- تفعيل حساب المعلم يتم إداريًا، وليس من خلال تسجيل ذاتي مفتوح.
- تم تعيين حساب المالك المؤكد كأول مدير والتحقق من دوره في قاعدة البيانات؛ لا يمكن لأي مستخدم ترقية نفسه إلى مدير. تفعيل حساب المعلم يتم من لوحة الإدارة بعد إنشاء حسابه من بوابة الطالب.
- أنواع الأسئلة الإضافية والتقارير التفصيلية حسب الصف والفصل والفترات الزمنية ما زالت قيد التطوير. دعم المرفقات الحالي للصور وPDF حتى 5 ميجابايت لكل ملف.
- تم تأكيد ضبط Auth Site URL وRedirect URLs من مالك المنصة؛ ما زال اختبار تأكيد البريد واستعادة كلمة المرور وتسجيل الدخول الفعلي مطلوبًا.
- فحص كلمات المرور المسرّبة الأصلي داخل Supabase Auth غير متاح على الخطة المجانية، لذلك لم نطلب ترقية مدفوعة. كطبقة حماية إضافية، تفحص نماذج إنشاء الحساب واستعادة كلمة المرور كلمات المرور عبر Pwned Passwords من Have I Been Pwned باستخدام k-anonymity؛ يُرسل بادئة SHA-1 من خمسة أحرف فقط، ولا تُرسل كلمة المرور أو بصمتها الكاملة. هذا فحص على واجهة المنصة ولا يلغي تحذير Supabase الأصلي أو يمنع تجاوز الواجهة عبر استدعاء Auth مباشر.
- المشروع منشور على GitHub Pages؛ الخطط المجانية لها حدود استخدام وليست ضمانًا لخدمة غير محدودة أو مدى الحياة.

## فحوص الجودة
بعد بناء الموقع يتم تشغيل `node scripts/smoke-check.mjs` للتحقق من تصدير الصفحة الرئيسية وبوابات الطالب والمعلم والإدارة وصفحة استعادة كلمة المرور. كما ينفذ GitHub Actions فحص `npm audit --audit-level=high` قبل النشر.

## النشر
المستودع: https://github.com/tmshlpy-ai/floq


## Additional platform services
- Student portfolio: /student/portfolio/ for achievements, certificates, projects, and skill levels.
- Teacher tools: /teacher/tools/ for moderated public profiles, rights-confirmed content submissions, exam schedules, and practical assessment rubrics/scoring for students enrolled in the teacher's classes.
- Resource directory: /resources/ for approved teacher content, approved teacher profiles, published videos, upcoming published schedules for signed-in users, and the Egyptian university directory.
- Support and feedback: /support/ for issue reports and the three-level user rating.
- Admin service desk: /admin/services/ for content/profile review, issue triage, and feedback review.
- Admin health checks: /admin/health/ for a manual database/network/service-worker check. This is not continuous external monitoring.
- PWA installation help is shown through a user-triggered install control where the browser supports it. On iOS, use Safari Share > Add to Home Screen.

All additional service tables use row-level security. Public users can read only approved teacher profiles/content, published videos, and active directory entries. Personal portfolios, reports, feedback, and pending submissions are not publicly readable.

- Safe render-error telemetry is visible in /admin/health/; it records only a generic code and route, never credentials or raw exception details.


## Portal session isolation
Student, teacher, admin, and parent sessions use separate browser storage keys. A separate one-time recovery client routes password-reset sessions into the intended portal. After the first release of this change, sign in once in each portal on the device you use. The unit test checks that the portal and recovery storage keys are unique; real-account cross-portal tests still need manual sign-off.

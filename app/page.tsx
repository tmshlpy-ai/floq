"use client";

import Link from "next/link";
import { useState } from "react";

const pathways = [
  { icon: "🎒", title: "المرحلة الابتدائية", detail: "تدريب منظم يناسب الصفوف والمواد الأساسية.", tone: "blue" },
  { icon: "📘", title: "المرحلة الإعدادية", detail: "اختبارات ومراجعات تساعدك تتابع مستواك.", tone: "violet" },
  { icon: "🎓", title: "المرحلة الثانوية", detail: "تدريب حسب المادة والموضوع والصف الدراسي.", tone: "teal" },
  { icon: "🏅", title: "كليات علوم الرياضة", detail: "مسار جامعي للمقررات والمهارات والتقييم العملي.", tone: "gold" },
];

const highlights = [
  { icon: "🧩", title: "اختبارات تفاعلية", detail: "تدريب منظم وأسئلة متنوعة مع حفظ المحاولة ومراجعة النتيجة." },
  { icon: "📈", title: "متابعة التقدم", detail: "افهم أداءك وحدد الموضوعات التي تحتاج إلى مزيد من التدريب." },
  { icon: "🗂️", title: "مكتبة تعليمية", detail: "مساحة منظمة للمصادر والشروحات والمواد التعليمية التي ينشرها المعلمون والإدارة." },
  { icon: "👩‍🏫", title: "أدوات المعلم", detail: "فصول وبنوك أسئلة وامتحانات وتقارير لمتابعة الطلاب." },
  { icon: "🏅", title: "ملف إنجاز الطالب", detail: "اجمع إنجازاتك وشهاداتك ومهاراتك في ملف واحد." },
  { icon: "🗓️", title: "جدول الامتحانات", detail: "تابع المواعيد المنشورة واستعد لاختباراتك مبكرًا." },
  { icon: "🎯", title: "تقييم المهارات", detail: "معايير واضحة لتقييم الأداء والمهارات العملية." },
  { icon: "🛟", title: "الدعم والبلاغات", detail: "أرسل مشكلة أو ملاحظة لمراجعتها من فريق الإدارة." },
  { icon: "🤖", title: "مركز المساعدة الذكية", detail: "أنشئ طلبات تعليمية منظمة واستخدمها مع NotebookLM أو خدمات الذكاء الاصطناعي المجانية التي تختارها." },
  { icon: "🏆", title: "الإنجازات والتحفيز", detail: "تابع نقاطك وشاراتك وتحدياتك، وشارك في لوحة الشرف الاختيارية." },
  { icon: "👨‍👩‍👧", title: "متابعة ولي الأمر", detail: "بوابة مستقلة تعرض تقارير الأبناء المرتبطين بإذنهم دون تعديل إجاباتهم." },
];

const faqs = [
  ["هل استخدام فلوك مجاني؟", "نعم، المنصة موجهة للاستخدام المجاني، مع الالتزام بحدود الخدمات المجانية المتاحة للاستضافة والتشغيل."],
  ["كيف أبدأ كطالب؟", "أنشئ حسابك من بوابة الطالب، واختر مرحلتك وصفك أو مسارك الجامعي، ثم تصفح الاختبارات والمحتوى المتاح."],
  ["ماذا تقدم المنصة للمعلم؟", "توفر أدوات لإدارة الفصول وبنوك الأسئلة والاختبارات ومتابعة محاولات الطلاب ونتائجهم."],
  ["هل يمكن تثبيت فلوك على الهاتف؟", "يمكن تثبيت المنصة على الأجهزة والمتصفحات المدعومة. استخدم زر التثبيت الموجود أسفل الصفحة أو تعليمات المتصفح."],
  ["كيف ينضم المعلم إلى فلوك؟", "ينشئ المعلم حسابًا من بوابة المعلم ويرسل طلب اعتماد. تراجع الإدارة الطلب، وتُفعّل أدوات المعلم بعد الموافقة فقط لحماية الطلاب والمحتوى."],
  ["لماذا لا تظهر اختبارات صفّي؟", "تظهر للطالب الاختبارات المنشورة والمتاحة لصفه أو فصله فقط. نفضّل عدم عرض محتوى غير منشور أو غير مطابق للصف."],
];

export default function Home() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  return (
    <main className="home-shell">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "EducationalOrganization", name: "FLOQ | فلوك", url: "https://tmshlpy-ai.github.io/floq/", description: "منصة تعليمية عربية مجانية للطلاب والمعلمين في المراحل الابتدائية والإعدادية والثانوية وكليات علوم الرياضة." },
          { "@type": "WebSite", name: "FLOQ | فلوك", url: "https://tmshlpy-ai.github.io/floq/", inLanguage: "ar" }
        ]
      }) }} />
      <a className="home-skip" href="#home-content">انتقل إلى المحتوى</a>
      <header className="home-header">
        <Link className="home-brand" href="/" >
          <span className="home-brand-mark" aria-hidden="true">F</span>
          <span><strong>FLOQ</strong><small>فلوك للتعلّم والاختبار</small></span>
        </Link>
        <nav className="home-nav" aria-label="القائمة الرئيسية">
          <a href="#pathways">المراحل الدراسية</a>
          <a href="#features">مميزات المنصة</a>
          <a href="#faq">الأسئلة الشائعة</a>
          <Link href="/resources/">المكتبة</Link><Link href="/schools/">دليل المدارس</Link><Link href="/universities/">دليل الجامعات</Link><Link href="/parent/">ولي الأمر</Link>
        </nav>
        <div className="home-header-actions">
          <Link className="home-login" href="/teacher/">دخول المعلم</Link>
          <Link className="home-header-cta" href="/student/">ابدأ كطالب <span aria-hidden="true">←</span></Link>
        </div>
      </header>
      <nav className="home-mobile-nav" aria-label="روابط سريعة">
        <a href="#pathways">المراحل</a><a href="#features">المميزات</a><Link href="/schools/">دليل المدارس</Link><Link href="/universities/">دليل الجامعات</Link><Link href="/resources/">المكتبة</Link><Link href="/parent/">ولي الأمر</Link><a href="#faq">الأسئلة الشائعة</a>
      </nav>

      <div id="home-content">
        <section className="home-hero">
          <div className="home-hero-copy">
            <span className="home-kicker"><i /> منصة تعليمية عربية متكاملة</span>
            <h1>تعلّم بوضوح.<br /><em>اختبر قدراتك.</em><br />وتقدّم بثقة.</h1>
            <p>فلوك تجمع التعلّم والاختبارات ومتابعة الأداء في مساحة واحدة، بتجربة بسيطة للطالب وأدوات عملية للمعلم.</p>
            <div className="home-hero-actions">
              <Link className="home-primary-btn" href="/student/">ابدأ رحلتك التعليمية <span aria-hidden="true">←</span></Link>
              <Link className="home-secondary-btn" href="/teacher/">أنا معلم</Link>
            </div>
            <div className="home-trust-row">
              <span><b>✓</b> واجهة عربية</span>
              <span><b>✓</b> مناسبة للهاتف</span>
              <span><b>✓</b> استخدام مجاني</span>
            </div>
          </div>
          <div className="home-hero-art" aria-label="مساحة تعليمية رقمية" role="img">
            <div className="home-art-orbit orbit-one" /><div className="home-art-orbit orbit-two" />
            <div className="home-art-card home-art-main">
              <div className="home-art-card-top"><span className="home-art-logo">F</span><span>رحلتك التعليمية</span><span className="home-art-live">● متاح</span></div>
              <div className="home-art-title">خطوة صغيرة كل يوم</div>
              <div className="home-art-subtitle">تعلّم • تدرب • راجع تقدمك</div>
              <div className="home-art-progress"><span /></div>
              <div className="home-art-bottom"><span>الاستمرار يصنع الفرق</span><strong>+1 خطوة</strong></div>
            </div>
            <div className="home-float-card float-top"><span>📝</span><div><strong>اختبارات تفاعلية</strong><small>تدرّب في أي وقت</small></div></div>
            <div className="home-float-card float-bottom"><span>📊</span><div><strong>تابع تقدمك</strong><small>نتائجك في مكان واحد</small></div></div>
            <div className="home-art-dot dot-one" /><div className="home-art-dot dot-two" />
          </div>
          <div className="home-hero-glow" />
        </section>

        <section className="home-proof-strip" aria-label="نظرة سريعة على فلوك">
          <div><strong>٣</strong><span>مراحل دراسية مدرسية</span></div>
          <div><strong>٤</strong><span>مسارات تعليمية</span></div>
          <div><strong>٤</strong><span>مساحات مستقلة للطالب والمعلم وولي الأمر والإدارة</span></div>
          <div><strong>٠</strong><span>رسوم اشتراك للطلاب والمعلمين</span></div>
          <p>تُضاف الاختبارات والمقررات والسجلات تدريجيًا بعد مراجعة مصادرها، ولا تُعرض البيانات غير الموثقة على أنها معتمدة.</p>
        </section>

        <section className="home-pathways home-section" id="pathways">
          <div className="home-section-heading">
            <span className="home-overline">مساراتك التعليمية</span>
            <h2>مساحة تناسب مرحلتك</h2>
            <p>ابدأ من المسار المناسب لك، واستكشف ما هو متاح من اختبارات ومصادر تعليمية.</p>
          </div>
          <div className="home-pathway-grid">
            {pathways.map((item) => <article className={`home-pathway-card tone-${item.tone}`} key={item.title}>
              <span className="home-pathway-icon" aria-hidden="true">{item.icon}</span>
              <div><h3>{item.title}</h3><p>{item.detail}</p></div>
              <Link href="/student/" aria-label={`استكشف ${item.title}`}>استكشف المسار <span aria-hidden="true">←</span></Link>
            </article>)}
          </div>
        </section>

        <section className="home-how home-section" aria-labelledby="home-how-title">
          <div className="home-section-heading">
            <span className="home-overline">رحلتك مع فلوك</span>
            <h2 id="home-how-title">ابدأ في أربع خطوات واضحة</h2>
            <p>من اختيار مسارك إلى متابعة تقدمك، كل خطوة لها مكانها.</p>
          </div>
          <div className="home-steps-grid">
            <article className="home-step-card"><span className="home-step-number">01</span><span className="home-step-icon">🎯</span><h3>اختر مرحلتك</h3><p>حدد الصف الدراسي أو المسار الجامعي المناسب لك.</p></article>
            <article className="home-step-card"><span className="home-step-number">02</span><span className="home-step-icon">📚</span><h3>اكتشف المتاح</h3><p>تصفح الاختبارات والمصادر والفصول المنشورة لمرحلتك.</p></article>
            <article className="home-step-card"><span className="home-step-number">03</span><span className="home-step-icon">✍️</span><h3>تدرّب واحفظ محاولتك</h3><p>حلّ الاختبار وتابع الوقت، مع حفظ إجاباتك أثناء المحاولة.</p></article>
            <article className="home-step-card"><span className="home-step-number">04</span><span className="home-step-icon">📈</span><h3>راجع تطورك</h3><p>شاهد نتائجك ونقاط قوتك والموضوعات التي تحتاج إلى تدريب.</p></article>
          </div>
        </section>

        <section className="home-features home-section" id="features">
          <div className="home-section-heading">
            <span className="home-overline">كل أدواتك في مكان واحد</span>
            <h2>تجربة تعليمية مصممة لتسهّل عليك</h2>
            <p>من أول تسجيل الدخول إلى متابعة النتائج، كل شيء مرتب وواضح.</p>
          </div>
          <div className="home-feature-grid">
            {highlights.map((item, index) => <article className="home-feature-card" key={item.title}>
              <span className="home-feature-number">0{index + 1}</span>
              <span className="home-feature-icon" aria-hidden="true">{item.icon}</span>
              <h3>{item.title}</h3><p>{item.detail}</p>
            </article>)}
          </div>
          <div className="home-feature-links">
            <Link href="/student/past-exams/">أرشيف الامتحانات السابقة <span>←</span></Link>
            <Link href="/student/portfolio/">ملف إنجاز الطالب <span>←</span></Link>
            <Link href="/resources/">مكتبة الفيديوهات والمصادر والجدول <span>←</span></Link>
            <Link href="/schools/">دليل المدارس والجامعات <span>←</span></Link>
            <Link href="/teacher/tools/">ملفات المدرسين وأدواتهم <span>←</span></Link>
            <Link href="/support/">الدعم والإبلاغ عن مشكلة <span>←</span></Link>
            <Link href="/student/study-plan/">خطة المذاكرة اليومية <span>←</span></Link>
            <Link href="/student/challenges/">التحديات والإنجازات <span>←</span></Link>
            <Link href="/student/leaderboard/">لوحة الشرف والمنافسة <span>←</span></Link>
            <Link href="/student/insights/">تحليل مستواك الدراسي <span>←</span></Link>
            <Link href="/student/learning/">دروسي وواجباتي <span>←</span></Link>
            <Link href="/teacher/classes/">إدارة فصول المعلم <span>←</span></Link>
            <Link href="/teacher/courses/">المقررات الجامعية <span>←</span></Link>
            <Link href="/teacher/reports/">تقارير ومقارنة النتائج <span>←</span></Link>
          </div>
        </section>

        <section className="home-roles">
          <div className="home-roles-copy"><span className="home-overline">كل شخص له مساحته</span><h2>بوابة الطالب وبوابة المعلم، كل واحدة بتجربتها.</h2><p>الطالب يركز على التعلّم والاختبارات والنتائج، والمعلم يدير فصوله وأسئلته ومحتواه وتقاريره، وولي الأمر يتابع تقدم الأبناء من مساحة مستقلة وآمنة.</p></div>
          <div className="home-role-cards">
            <Link href="/student/" className="home-role-card"><span>🎒</span><div><strong>مساحة الطالب</strong><small>اختباراتك، نتائجك، إنجازاتك</small></div><b>←</b></Link>
            <Link href="/teacher/" className="home-role-card"><span>👩‍🏫</span><div><strong>مساحة المعلم</strong><small>فصولك، أسئلتك، تقاريرك</small></div><b>←</b></Link>
            <Link href="/parent/" className="home-role-card"><span>👨‍👩‍👧</span><div><strong>مساحة ولي الأمر</strong><small>متابعة الأبناء وتقارير تقدمهم</small></div><b>←</b></Link>
          </div>
        </section>

        <section className="home-faq home-section" id="faq">
          <div className="home-section-heading"><span className="home-overline">إجابات سريعة</span><h2>أسئلة بتدور في بالك؟</h2><p>معلومات مختصرة تساعدك تبدأ.</p></div>
          <div className="home-faq-list">
            {faqs.map(([question, answer], index) => <article className={openFaq === index ? "home-faq-item is-open" : "home-faq-item"} key={question}>
              <button type="button" aria-expanded={openFaq === index} onClick={() => setOpenFaq(openFaq === index ? null : index)}><span>{question}</span><b aria-hidden="true">{openFaq === index ? "−" : "+"}</b></button>
              {openFaq === index && <p>{answer}</p>}
            </article>)}
          </div>
        </section>

        <section className="home-final-cta">
          <div><span className="home-overline">ابدأ من هنا</span><h2>مستقبلك الدراسي يستحق بداية منظمة.</h2><p>انضم إلى فلوك وابدأ بخطوتك التالية.</p></div>
          <div><Link href="/student/" className="home-primary-btn">ابدأ كطالب <span>←</span></Link><Link href="/teacher/" className="home-cta-teacher">بوابة المعلم</Link></div>
        </section>
      </div>
      <footer className="home-footer"><Link className="home-brand" href="/"><span className="home-brand-mark">F</span><span><strong>FLOQ</strong><small>فلوك للتعلّم والاختبار</small></span></Link><p>منصة تعليمية عربية مستقلة — © {new Date().getFullYear()} FLOQ</p><div><Link href="/resources/">المكتبة</Link><Link href="/schools/">دليل المدارس</Link><Link href="/support/">الدعم</Link><Link href="/teacher/">المعلمون</Link><Link href="/parent/">ولي الأمر</Link></div></footer>
    </main>
  );
}

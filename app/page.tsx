"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { adminSupabase, parentSupabase, restoreLegacyStudentSession, supabase, teacherSupabase } from "../lib/supabase";

const publicSiteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://smart-test-seven.vercel.app/";

const pathways = [
  { icon: "🎒", title: "الابتدائية", detail: "خطوات سهلة وتدريب مناسب لكل صف.", tone: "sky" },
  { icon: "📘", title: "الإعدادية", detail: "اختبارات ومراجعات تساعدك تفهم وتتقدم.", tone: "violet" },
  { icon: "🚀", title: "الثانوية", detail: "تدريب منظم ومتابعة مستمرة لمستواك.", tone: "mint" },
  { icon: "🎓", title: "التعليم الجامعي", detail: "مسارات جامعية ومقررات وتقييمات عملية.", tone: "amber" },
];

const features = [
  { icon: "🧠", title: "اختبارات تفاعلية", detail: "أنواع متنوعة من الأسئلة وتجربة واضحة على الهاتف والكمبيوتر." },
  { icon: "📊", title: "نتائج وتحليل", detail: "تابع درجاتك ومحاولاتك واكتشف نقاط القوة وما يحتاج إلى مراجعة." },
  { icon: "📚", title: "مركز التعلم", detail: "مصادر ودروس وواجبات وخطة مذاكرة في مساحة واحدة." },
  { icon: "✍️", title: "أدوات المعلم", detail: "أنشئ الاختبارات وبنوك الأسئلة والفصول وتابع أداء طلابك." },
  { icon: "🏅", title: "إنجازات وشهادات", detail: "احتفظ بإنجازاتك وشهاداتك وملفك التعليمي." },
  { icon: "🛟", title: "دعم ومتابعة", detail: "تواصل مع الإدارة وتابع رسائلك وطلباتك." },
];

const faqs = [
  ["هل SMART TEST مجانية؟", "نعم، المنصة متاحة مجانًا للطلاب والمعلمين، مع مراعاة الحدود التشغيلية للخدمات المجانية المستخدمة."],
  ["من يمكنه استخدام المنصة؟", "المنصة مخصصة لطلاب المرحلة الابتدائية والإعدادية والثانوية، بالإضافة إلى المسارات الجامعية المتاحة."],
  ["كيف يبدأ الطالب؟", "اضغط تسجيل طالب، أكمل بياناتك الدراسية واختر النوع، ثم ادخل إلى مساحتك التعليمية."],
  ["ماذا يستطيع المعلم أن يفعل؟", "يمكن للمعلم إنشاء الفصول والاختبارات وبنوك الأسئلة، ومتابعة المحاولات والدرجات والتقارير بعد تفعيل الحساب."],
  ["هل تعمل على الهاتف؟", "تم تصميم الواجهات لتناسب الشاشات الصغيرة، ويمكن تثبيت المنصة كتطبيق على الأجهزة والمتصفحات المدعومة."],
];

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("home") === "1") return;
    if (window.location.hostname.includes("smart-test-teacher-panel")) {
      router.replace("/teacher/");
      return;
    }
    let active = true;

    async function openSavedPortal() {
      const portals = [
        { role: "admin", client: adminSupabase, href: "/admin/" },
        { role: "teacher", client: teacherSupabase, href: "/teacher/" },
        { role: "student", client: supabase, href: "/student/" },
        { role: "parent", client: parentSupabase, href: "/parent/" },
      ] as const;

      for (const portal of portals) {
        let session = (await portal.client.auth.getSession()).data.session;
        if (!session && portal.role === "student") {
          session = await restoreLegacyStudentSession();
        }
        if (!session || !active) continue;

        const { data: profile, error } = await portal.client
          .from("profiles")
          .select("role")
          .eq("id", session.user.id)
          .maybeSingle();

        if (!active) return;
        if (error || profile?.role !== portal.role) continue;

        router.replace(portal.href);
        return;
      }
    }

    void openSavedPortal().catch(() => {
      // Keep the public homepage available if the session service is temporarily unreachable.
    });

    return () => {
      active = false;
    };
  }, [router]);

  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [activeShelf, setActiveShelf] = useState("primary");
  const shelves = [
    { id: "primary", label: "الابتدائية", grades: "من الصف الأول إلى السادس", subjects: ["اللغة العربية", "الرياضيات", "العلوم", "اللغة الإنجليزية"], note: "اختَر صفك وابدأ من الكتاب المدرسي الرسمي." },
    { id: "prep", label: "الإعدادية", grades: "من الصف الأول إلى الثالث", subjects: ["اللغة العربية", "الرياضيات", "العلوم", "الدراسات", "اللغة الإنجليزية"], note: "مراجع ومصادر منظمة حسب الصف والفصل الدراسي." },
    { id: "secondary", label: "الثانوية", grades: "من الصف الأول إلى الثالث", subjects: ["اللغة العربية", "الرياضيات", "الفيزياء", "الكيمياء", "الأحياء"], note: "مساحة للمراجعة والتدريب وفق المنهج المعلن." },
    { id: "university", label: "الجامعة", grades: "المقررات والكليات المتاحة", subjects: ["المقررات الجامعية", "علوم الرياضة", "مصادر الكليات"], note: "المقررات الجامعية تظهر وفق ما تم إدراجه واعتماده." },
  ];
  const selectedShelf = shelves.find((shelf) => shelf.id === activeShelf) ?? shelves[0];
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "EducationalOrganization",
        name: "SMART TEST",
        alternateName: ["سمارت تيست", "سمارت تست", "اختبر بذكاء"],
        url: publicSiteUrl,
        description: "منصة SMART TEST التعليمية العربية المجانية للطلاب والمعلمين، للاختبارات التفاعلية والتعلم ومتابعة النتائج.",
        logo: publicSiteUrl + "icon.svg",
        educationalAudience: ["طلاب الابتدائي", "طلاب الإعدادي", "طلاب الثانوي", "المعلمون"],
      },
      {
        "@type": "WebSite",
        name: "SMART TEST | اختبر بذكاء",
        alternateName: ["سمارت تيست", "Smart Test"],
        url: publicSiteUrl,
        inLanguage: "ar",
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map(([question, answer]) => ({
          "@type": "Question",
          name: question,
          acceptedAnswer: { "@type": "Answer", text: answer },
        })),
      },
    ],
  };

  return (
    <main className="smart-home">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <a className="smart-skip" href="#smart-content">انتقل إلى المحتوى</a>

      <header className="smart-header">
        <Link className="smart-brand" href="/?home=1" aria-label="SMART TEST الصفحة الرئيسية">
          <span className="smart-brand-symbol" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M34 12c-3-3-6-4-11-4-7 0-12 4-12 9 0 5 4 7 12 9 7 2 11 4 11 9s-5 9-13 9c-6 0-11-2-15-6" /></svg></span>
          <span><strong>SMART TEST</strong><small>اختبر بذكاء</small></span>
        </Link>
        <nav className="smart-nav" aria-label="القائمة الرئيسية">
          <a href="#smart-paths">المراحل الدراسية</a>
          <a href="#smart-features">مميزات المنصة</a>
          <a href="#smart-library">المكتبة</a>
          <a href="#smart-faq">الأسئلة الشائعة</a>
          <Link href="/schools/">دليل المدارس</Link>
        </nav>
        <div className="smart-header-actions">
          <Link className="smart-teacher-register" href="/teacher/?register=1">تسجيل معلم</Link>
          <Link className="smart-student-register" href="/student/register/">تسجيل طالب <span aria-hidden="true">←</span></Link>
        </div>
      </header>

      <nav className="smart-mobile-nav" aria-label="روابط سريعة">
        <a href="#smart-paths">المراحل</a><a href="#smart-features">المميزات</a><a href="#smart-library">المكتبة</a>
        <a href="#smart-faq">الأسئلة الشائعة</a><Link href="/schools/">دليل المدارس</Link>
      </nav>

      <div id="smart-content">
        <section className="smart-hero">
          <div className="smart-hero-copy">
            <span className="smart-kicker"><i /> منصة تعليمية عربية مجانية</span>
            <h1>كل خطوة في تعلّمك<br /><em>تستحق أن تُحسب.</em></h1>
            <p>SMART TEST تجمع الاختبارات التفاعلية والتعلّم ومتابعة النتائج في مكان واحد؛ مساحة واضحة للطالب، وأدوات عملية للمعلم.</p>
            <div className="smart-hero-actions">
              <Link href="/student/register/" className="smart-primary">ابدأ كطالب <span>←</span></Link>
              <Link href="/teacher/?register=1" className="smart-secondary">أنا معلم</Link>
            </div>
            <div className="smart-trust">
              <span><b>✓</b> مجانية للطلاب والمعلمين</span>
              <span><b>✓</b> واجهة عربية سهلة</span>
              <span><b>✓</b> مصممة للهاتف</span>
            </div>
          </div>

          <div className="smart-hero-visual" role="img" aria-label="رسم توضيحي لطالبين يتعلمان ويستخدمان الاختبارات الرقمية">
            <div className="smart-visual-blob blob-a" /><div className="smart-visual-blob blob-b" />
            <div className="smart-study-board">
              <div className="smart-board-top"><span className="smart-board-logo">S</span><span>مساحتك التعليمية</span><b>● متاح الآن</b></div>
              <div className="smart-board-title">تقدّمك يبدأ بخطوة</div>
              <div className="smart-board-sub">تعلّم · تدرب · راجع · كرر</div>
              <div className="smart-board-progress"><span /></div>
              <div className="smart-board-foot"><span>إنجاز اليوم</span><strong>72%</strong></div>
              <div className="smart-board-bars"><i /><i /><i /><i /><i /><i /><i /></div>
            </div>
            <div className="smart-student-art">
              <svg viewBox="0 0 480 330" role="presentation" aria-hidden="true">
                <circle cx="240" cy="166" r="135" fill="#e6ecff" opacity=".8"/>
                <circle cx="110" cy="75" r="13" fill="#f4bd61"/><path d="M105 44l5-17 7 18M74 79l-16 4 17 7" stroke="#f4bd61" strokeWidth="5" strokeLinecap="round"/>
                <path d="M65 270c7-52 39-81 84-81s77 29 84 81" fill="#5e72cc"/>
                <path d="M104 114c0-34 23-58 54-58s54 24 54 58v33c0 34-24 62-54 62s-54-28-54-62z" fill="#c9865c"/>
                <path d="M101 119c-8-42 17-77 58-77 33 0 54 20 58 53-13-8-21-22-24-37-17 19-50 29-91 27z" fill="#28314b"/>
                <circle cx="137" cy="135" r="4" fill="#28314b"/><circle cx="178" cy="135" r="4" fill="#28314b"/>
                <path d="M145 157c8 8 19 8 27 0" stroke="#8a4d43" strokeWidth="4" fill="none" strokeLinecap="round"/>
                <path d="M253 270c8-54 39-83 87-83s78 29 85 83" fill="#23a18d"/>
                <path d="M277 112c0-34 23-57 54-57s54 23 54 57v34c0 34-23 61-54 61s-54-27-54-61z" fill="#e0a77d"/>
                <path d="M274 117c-9-39 17-76 58-76 32 0 53 20 57 50-23 2-42-9-55-27-11 18-29 30-60 34z" fill="#3b2c34"/>
                <circle cx="310" cy="135" r="4" fill="#352c35"/><circle cx="351" cy="135" r="4" fill="#352c35"/>
                <path d="M319 157c8 8 19 8 27 0" stroke="#a55e55" strokeWidth="4" fill="none" strokeLinecap="round"/>
                <path d="M179 231l59-20 59 20-59 24z" fill="#fff"/><path d="M238 255v41M238 255l-58-24v40l58 25 58-25v-40z" stroke="#536bc4" strokeWidth="4" fill="#f8fbff" strokeLinejoin="round"/>
                <path d="M238 255v41" stroke="#536bc4" strokeWidth="3"/><path d="M194 237l42-14M250 223l28 10" stroke="#d7def7" strokeWidth="3" strokeLinecap="round"/>
                <path d="M392 58l8 17 17 8-17 8-8 17-8-17-17-8 17-8z" fill="#f0b64d"/>
                <path d="M82 180l6 12 12 6-12 6-6 12-6-12-12-6 12-6z" fill="#8e7bdc"/>
                <path d="M390 230l6 12 12 6-12 6-6 12-6-12-12-6 12-6z" fill="#f0b64d"/>
              </svg>
            </div>
            <div className="smart-float smart-float-one"><span>📝</span><div><strong>اختبارات ذكية</strong><small>تدريب في أي وقت</small></div></div>
            <div className="smart-float smart-float-two"><span>🏆</span><div><strong>إنجازاتك تكبر</strong><small>خطوة وراء خطوة</small></div></div>
          </div>
        </section>

        <section className="smart-metrics" aria-label="نظرة سريعة على المنصة">
          <div><strong>٣</strong><span>مراحل مدرسية</span></div>
          <div><strong>٨</strong><span>أنواع أسئلة في المحرك</span></div>
          <div><strong>٢</strong><span>بوابتان منفصلتان</span></div>
          <div><strong>٠</strong><span>رسوم اشتراك</span></div>
        </section>

        <section className="smart-section" id="smart-paths">
          <div className="smart-section-heading"><span>مساراتك التعليمية</span><h2>ابدأ من مرحلتك، وتقدّم بطريقتك</h2><p>محتوى واختبارات مرتبة لتصل إلى ما تحتاجه بسهولة.</p></div>
          <div className="smart-path-grid">
            {pathways.map((item) => <article className={`smart-path-card tone-${item.tone}`} key={item.title}>
              <span className="smart-card-icon">{item.icon}</span><h3>{item.title}</h3><p>{item.detail}</p>
              <Link href="/student/register/">استكشف المسار <span>←</span></Link>
            </article>)}
          </div>
        </section>

        <section className="smart-library" id="smart-library">
          <div className="smart-library-heading">
            <span>مكتبتك التعليمية</span>
            <h2>رفوف مرتبة حسب مرحلتك ومناهجك</h2>
            <p>اختَر مرحلتك لتصل إلى المواد والمصادر المناسبة. نوجّهك إلى الكتب الرسمية، ولا نعرض كتابًا على أنه متاح داخل المنصة إلا إذا تم نشره واعتماده.</p>
          </div>
          <div className="smart-library-tabs" role="tablist" aria-label="اختيار المرحلة التعليمية">
            {shelves.map((shelf) => <button key={shelf.id} type="button" role="tab" aria-selected={activeShelf === shelf.id} className={activeShelf === shelf.id ? "is-active" : ""} onClick={() => setActiveShelf(shelf.id)}>{shelf.label}</button>)}
          </div>
          <div className="smart-library-panel">
            <div className="smart-library-art" aria-hidden="true"><span>📚</span><i>✦</i><b>✎</b></div>
            <div className="smart-library-copy">
              <span className="smart-library-grades">{selectedShelf.grades}</span>
              <h3>مكتبة {selectedShelf.label}</h3>
              <p>{selectedShelf.note}</p>
              <div className="smart-library-subjects">{selectedShelf.subjects.map((subject) => <span key={subject}>{subject}</span>)}</div>
              <div className="smart-library-actions">
                <Link href="/resources/">استكشف المكتبة والدليل الأكاديمي ←</Link>
                <a href="https://studentbooks.moe.gov.eg/Books" target="_blank" rel="noreferrer">الكتب المدرسية الرسمية ↗</a>
              </div>
            </div>
          </div>
        </section>

        <section className="smart-feature-section" id="smart-features">
          <div className="smart-section-heading"><span>كل أدواتك في مكان واحد</span><h2>من أول سؤال إلى متابعة إنجازك</h2><p>مساحة واحدة تجمع التدريب والتقييم والتنظيم والتواصل.</p></div>
          <div className="smart-feature-grid">
            {features.map((item, index) => <article className="smart-feature-card" key={item.title}>
              <span className="smart-feature-index">0{index + 1}</span><span className="smart-card-icon">{item.icon}</span><h3>{item.title}</h3><p>{item.detail}</p>
            </article>)}
          </div>
        </section>

        <section className="smart-roles">
          <div className="smart-roles-copy"><span className="smart-overline">تجربة تناسب دورك</span><h2>الطالب يركّز على تعلّمه، والمعلم يدير فصله.</h2><p>لكل مستخدم مساحة مستقلة، بصفحات واضحة وأدوات مناسبة لاحتياجاته.</p></div>
          <div className="smart-role-grid">
            <Link href="/student/register/" className="smart-role-card"><span>🎒</span><div><strong>تسجيل طالب</strong><small>الاختبارات · النتائج · خطة المذاكرة · الإنجازات</small></div><b>←</b></Link>
            <Link href="/teacher/?register=1" className="smart-role-card"><span>👩‍🏫</span><div><strong>تسجيل معلم</strong><small>الفصول · بنك الأسئلة · الاختبارات · التقارير</small></div><b>←</b></Link>
          </div>
        </section>

        <section className="smart-faq" id="smart-faq">
          <div className="smart-section-heading"><span>إجابات سريعة</span><h2>أسئلة شائعة عن سمارت تيست</h2><p>كل ما تحتاج إلى معرفته قبل أن تبدأ.</p></div>
          <div className="smart-faq-list">
            {faqs.map(([question, answer], index) => <article className={openFaq === index ? "smart-faq-item is-open" : "smart-faq-item"} key={question}>
              <button type="button" aria-expanded={openFaq === index} onClick={() => setOpenFaq(openFaq === index ? null : index)}><span>{question}</span><b>{openFaq === index ? "−" : "+"}</b></button>
              {openFaq === index && <p>{answer}</p>}
            </article>)}
          </div>
        </section>

        <section className="smart-bottom-cta">
          <div><span className="smart-overline">خطوتك التالية تبدأ الآن</span><h2>خلي تعلّمك أوضح، واختباراتك أذكى.</h2><p>انضم إلى SMART TEST وابدأ رحلتك التعليمية.</p></div>
          <div><Link href="/student/register/" className="smart-bottom-primary">تسجيل طالب</Link><Link href="/teacher/?register=1" className="smart-bottom-secondary">تسجيل معلم</Link></div>
        </section>
      </div>

      <footer className="smart-footer">
        <Link className="smart-brand" href="/?home=1"><span className="smart-brand-symbol" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M34 12c-3-3-6-4-11-4-7 0-12 4-12 9 0 5 4 7 12 9 7 2 11 4 11 9s-5 9-13 9c-6 0-11-2-15-6" /></svg></span><span><strong>SMART TEST</strong><small>اختبر بذكاء</small></span></Link>
        <p>منصة تعليمية عربية مستقلة ومجانية · © {new Date().getFullYear()} SMART TEST</p>
        <div><Link href="/resources/">المكتبة</Link><Link href="/schools/">دليل المدارس</Link><Link href="/support/">الدعم</Link><Link href="/admin/">الإدارة</Link></div>
      </footer>
    </main>
  );
}

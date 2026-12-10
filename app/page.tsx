import Link from "next/link";

const subjects = [
  { icon: "⚗️", name: "الكيمياء", detail: "تفاعلات وتجارب ومفاهيم بطريقة مبسطة", tone: "violet" },
  { icon: "🧲", name: "الفيزياء", detail: "افهم القوانين والحركة والطاقة", tone: "blue" },
  { icon: "🧬", name: "الأحياء", detail: "اكتشف الكائنات وأسرار جسم الإنسان", tone: "green" },
  { icon: "🔬", name: "العلوم", detail: "تعلم بالملاحظة والتجربة والاستكشاف", tone: "teal" },
  { icon: "🌍", name: "الدراسات", detail: "تاريخ وجغرافيا وفهم العالم من حولك", tone: "orange" },
  { icon: "🔤", name: "اللغة الإنجليزية", detail: "مفردات وقواعد وتدريب مستمر", tone: "pink" },
  { icon: "📚", name: "اللغة العربية", detail: "قراءة ونحو وبلاغة وتعبير", tone: "gold" },
  { icon: "📐", name: "الرياضيات", detail: "من الحساب إلى التفكير وحل المسائل", tone: "indigo" },
];

const stages = [
  { icon: "🌱", name: "المرحلة الابتدائية", text: "خطوات واضحة وتدريبات تناسب البدايات." },
  { icon: "🚀", name: "المرحلة الإعدادية", text: "تدريب أعمق ومراجعة منظمة لكل مادة." },
  { icon: "🎯", name: "المرحلة الثانوية", text: "اختبارات ومراجعات تساعدك على الاستعداد." },
  { icon: "🎓", name: "التعليم الجامعي", text: "مساحة للاختبارات والمحتوى الجامعي المتخصص." },
];

export default function HomePage() {
  return (
    <main className="landing-page" dir="rtl">
      <header className="landing-header">
        <Link className="landing-brand" href="/" aria-label="SMART TEST الصفحة الرئيسية">
          <span className="landing-mark">S</span>
          <span><strong>SMART TEST</strong><small>اختبر بذكاء</small></span>
        </Link>
        <nav className="landing-nav" aria-label="القائمة الرئيسية">
          <a href="#subjects">المواد الدراسية</a>
          <a href="#stages">المراحل التعليمية</a>
          <a href="#about">عن المنصة</a>
        </nav>
        <div className="landing-header-actions">
          <Link className="landing-login-link" href="/teacher/">دخول المعلم</Link>
          <Link className="landing-header-cta" href="/student/">دخول الطالب</Link>
        </div>
      </header>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <span className="landing-kicker"><span className="landing-kicker-dot" /> منصة تعليمية عربية للاختبار والتعلّم</span>
          <h1>طريقك للتعلّم يبدأ من <span>اختبر بذكاء</span></h1>
          <p>منصة تجمع الاختبارات والتدريب والمتابعة في مكان واحد. تعلّم، جرّب، اكتشف نقاط قوتك، وخلّي كل محاولة تقرّبك من هدفك.</p>
          <div className="landing-hero-actions">
            <Link className="landing-primary-btn" href="/student/">ابدأ كطالب <span>←</span></Link>
            <Link className="landing-secondary-btn" href="/teacher/">مساحة المعلم</Link>
          </div>
          <div className="landing-trust-row">
            <span><b>✓</b> تجربة عربية سهلة</span>
            <span><b>✓</b> للمدارس والجامعات</span>
            <span><b>✓</b> تعلّم وتقييم في مكان واحد</span>
          </div>
        </div>
        <div className="landing-hero-art" aria-label="رسم تعليمي يرمز إلى العلوم والمعرفة">
          <div className="landing-orbit landing-orbit-one" />
          <div className="landing-orbit landing-orbit-two" />
          <div className="landing-float-card landing-float-top"><span>🧪</span><div><strong>اكتشف</strong><small>جرّب وتعلّم</small></div></div>
          <div className="landing-hero-illustration">
            <div className="landing-illustration-glow" />
            <div className="landing-book-stack"><span>📘</span><span>📗</span><span>📙</span></div>
            <div className="landing-atom">⚛️</div>
            <div className="landing-hero-cap">🎓</div>
            <div className="landing-spark landing-spark-a">✦</div>
            <div className="landing-spark landing-spark-b">✧</div>
          </div>
          <div className="landing-float-card landing-float-bottom"><span>📈</span><div><strong>تقدّم خطوة بخطوة</strong><small>تابع مستواك باستمرار</small></div></div>
        </div>
      </section>

      <section className="landing-quick-stats" aria-label="مميزات المنصة">
        <div><span className="landing-stat-icon">📝</span><strong>اختبارات تفاعلية</strong><small>تدريب وتقييم منظم</small></div>
        <div><span className="landing-stat-icon">📊</span><strong>متابعة الأداء</strong><small>اعرف مستواك وتقدمك</small></div>
        <div><span className="landing-stat-icon">👩‍🏫</span><strong>بوابتان منفصلتان</strong><small>مساحة للطالب والمعلم</small></div>
        <div><span className="landing-stat-icon">💡</span><strong>تعلّم أذكى</strong><small>موارد ومساعدة تعليمية</small></div>
      </section>

      <section className="landing-section" id="subjects">
        <div className="landing-section-heading">
          <div><span className="landing-section-kicker">ماذا ستتعلّم اليوم؟</span><h2>كل المواد التي تحتاجها، <span>في مكان واحد</span></h2></div>
          <p>اختَر المادة التي تريد تطوير مستواك فيها، وابدأ رحلتك التعليمية.</p>
        </div>
        <div className="landing-subject-grid">
          {subjects.map((subject) => (
            <Link className={`landing-subject-card subject-${subject.tone}`} href="/student/" key={subject.name}>
              <span className="landing-subject-icon">{subject.icon}</span>
              <span className="landing-subject-text"><strong>{subject.name}</strong><small>{subject.detail}</small></span>
              <span className="landing-subject-arrow">←</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="landing-stage-section" id="stages">
        <div className="landing-section-heading">
          <div><span className="landing-section-kicker">لكل مرحلة طريقها</span><h2>من أول خطوة إلى الجامعة</h2></div>
          <p>محتوى وتجربة تناسب احتياجات كل مرحلة تعليمية.</p>
        </div>
        <div className="landing-stage-grid">
          {stages.map((stage, index) => (
            <Link className="landing-stage-card" href="/student/" key={stage.name}>
              <span className="landing-stage-number">0{index + 1}</span>
              <span className="landing-stage-icon">{stage.icon}</span>
              <strong>{stage.name}</strong>
              <p>{stage.text}</p>
              <span className="landing-stage-link">ابدأ الآن ←</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="landing-about" id="about">
        <div className="landing-about-art"><span>💡</span><i>✦</i><b>+</b></div>
        <div><span className="landing-section-kicker">فكرتنا ببساطة</span><h2>التعلّم مش مجرد درجات… دي رحلة تطوّر.</h2><p>SMART TEST بتساعد الطالب يتدرّب ويتابع تقدمه، وبتوفر للمعلم أدوات لتنظيم الاختبارات ومراجعة النتائج. هدفنا نخلي تجربة التعلّم أوضح وأسهل.</p><div className="landing-about-actions"><Link className="landing-primary-btn" href="/student/">اكتشف مساحة الطالب</Link><Link className="landing-text-link" href="/teacher/">تعرّف على مساحة المعلم</Link></div></div>
      </section>

      <section className="landing-final-cta">
        <div><span>جاهز تبدأ؟</span><h2>خطوتك الجاية ممكن تغيّر طريقة تعلّمك.</h2><p>ادخل إلى مساحتك وابدأ من حيث أنت.</p></div>
        <div className="landing-final-actions"><Link className="landing-final-student" href="/student/">أنا طالب</Link><Link className="landing-final-teacher" href="/teacher/">أنا معلم</Link></div>
      </section>

      <footer className="landing-footer">
        <Link className="landing-brand" href="/"><span className="landing-mark">S</span><span><strong>SMART TEST</strong><small>اختبر بذكاء</small></span></Link>
        <p>منصة تعليمية عربية للاختبار والتعلّم.</p>
        <div><Link href="/support/">الدعم والمساعدة</Link><Link href="/resources/">الموارد التعليمية</Link></div>
        <small>© {new Date().getFullYear()} SMART TEST — جميع الحقوق محفوظة</small>
      </footer>
    </main>
  );
}

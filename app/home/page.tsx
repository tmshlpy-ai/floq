import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "SMART TEST — اختبر بذكاء",
  description: "منصة تعليمية واختبارات إلكترونية تساعد الطلاب والمعلمين على التعلم والتقييم بذكاء.",
};

export default function PublicHomePage() {
  const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");
  const homeHref = `${basePath}/`;
  const studentHref = `${basePath}/student/`;
  const teacherHref = `${basePath}/teacher/`;
  const adminHref = `${basePath}/admin/`;

  return (
    <main className="public-home" dir="rtl">
      <header className="public-home-header">
        <a href={homeHref} className="public-home-brand" aria-label="SMART TEST الصفحة الرئيسية">
          <span className="public-home-mark">S</span>
          <span><strong>SMART TEST</strong><small>اختبر بذكاء</small></span>
        </a>
        <span className="public-home-tag">منصة تعليمية واختبارات إلكترونية</span>
      </header>

      <section className="public-home-hero">
        <span className="public-home-eyebrow">التعلّم والتقييم في مكان واحد</span>
        <h1>اختبر بذكاء،<br /><em>وتقدّم بثقة.</em></h1>
        <p>مساحة تعليمية تجمع الطالب والمعلم في تجربة واضحة وسهلة؛ اختبارات إلكترونية، متابعة للنتائج، وأدوات تساعد على قياس التقدم.</p>
        <div className="public-home-actions">
          <a className="public-home-primary" href={studentHref}>دخول الطالب <span aria-hidden="true">←</span></a>
          <a className="public-home-secondary" href={teacherHref}>دخول المعلم</a>
        </div>
      </section>

      <section className="public-home-portals" aria-label="بوابات المنصة">
        <a href={studentHref} className="public-home-card">
          <span className="public-home-card-icon">01</span>
          <span className="public-home-card-copy"><strong>بوابة الطالب</strong><small>الوصول إلى الاختبارات، متابعة المحاولات، ومراجعة النتائج.</small></span>
          <span className="public-home-arrow" aria-hidden="true">←</span>
        </a>
        <a href={teacherHref} className="public-home-card">
          <span className="public-home-card-icon">02</span>
          <span className="public-home-card-copy"><strong>بوابة المعلم</strong><small>إنشاء الاختبارات، إدارة الأسئلة، ومتابعة أداء الطلاب.</small></span>
          <span className="public-home-arrow" aria-hidden="true">←</span>
        </a>
        <a href={adminHref} className="public-home-card">
          <span className="public-home-card-icon">03</span>
          <span className="public-home-card-copy"><strong>إدارة المنصة</strong><small>الدخول المخصص لإدارة SMART TEST ومتابعة إعداداتها.</small></span>
          <span className="public-home-arrow" aria-hidden="true">←</span>
        </a>
      </section>

      <footer className="public-home-footer">
        <span>SMART TEST — اختبر بذكاء</span>
        <span>منصة تعليمية رقمية</span>
      </footer>
    </main>
  );
}

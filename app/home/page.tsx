import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "SMART TEST — اختبر بذكاء",
  description: "منصة تعليمية واختبارات إلكترونية تساعد الطلاب والمعلمين على التعلم والتقييم بذكاء.",
};

export default function PublicHomePage() {
  return (
    <main className="public-home" dir="rtl">
      <header className="public-home-header">
        <Link href="/home/" className="public-home-brand" aria-label="SMART TEST الصفحة الرئيسية">
          <span className="public-home-mark">S</span>
          <span><strong>SMART TEST</strong><small>اختبر بذكاء</small></span>
        </Link>
        <span className="public-home-tag">منصة تعليمية واختبارات إلكترونية</span>
      </header>

      <section className="public-home-hero">
        <span className="public-home-eyebrow">التعلّم والتقييم في مكان واحد</span>
        <h1>اختبر بذكاء،<br /><em>وتقدّم بثقة.</em></h1>
        <p>مساحة تعليمية تجمع الطالب والمعلم في تجربة واضحة وسهلة؛ اختبارات إلكترونية، متابعة للنتائج، وأدوات تساعد على قياس التقدم.</p>
        <div className="public-home-actions">
          <Link className="public-home-primary" href="/student.html">دخول الطالب <span aria-hidden="true">←</span></Link>
          <Link className="public-home-secondary" href="/teacher.html">دخول المعلم</Link>
        </div>
      </section>

      <section className="public-home-portals" aria-label="بوابات المنصة">
        <Link href="/student.html" className="public-home-card">
          <span className="public-home-card-icon">01</span>
          <span className="public-home-card-copy"><strong>بوابة الطالب</strong><small>الوصول إلى الاختبارات، متابعة المحاولات، ومراجعة النتائج.</small></span>
          <span className="public-home-arrow" aria-hidden="true">←</span>
        </Link>
        <Link href="/teacher.html" className="public-home-card">
          <span className="public-home-card-icon">02</span>
          <span className="public-home-card-copy"><strong>بوابة المعلم</strong><small>إنشاء الاختبارات، إدارة الأسئلة، ومتابعة أداء الطلاب.</small></span>
          <span className="public-home-arrow" aria-hidden="true">←</span>
        </Link>
        <Link href="/admin/" className="public-home-card">
          <span className="public-home-card-icon">03</span>
          <span className="public-home-card-copy"><strong>إدارة المنصة</strong><small>الدخول المخصص لإدارة SMART TEST ومتابعة إعداداتها.</small></span>
          <span className="public-home-arrow" aria-hidden="true">←</span>
        </Link>
      </section>

      <footer className="public-home-footer">
        <span>SMART TEST — اختبر بذكاء</span>
        <span>منصة تعليمية رقمية</span>
      </footer>
    </main>
  );
}

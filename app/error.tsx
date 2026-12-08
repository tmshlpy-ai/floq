"use client";

import Link from "next/link";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="mark">F</span>FLOQ</Link>
        <span className="pill">حدث خطأ</span>
      </header>
      <section className="auth-wrap">
        <div className="auth-card" style={{ textAlign: "center" }}>
          <span className="feature-icon" style={{ margin: "0 auto" }}>⚠️</span>
          <span className="eyebrow">تعذر إكمال الطلب</span>
          <h1>حدث خطأ غير متوقع</h1>
          <p className="muted">حاول مرة أخرى. إذا استمرت المشكلة، ارجع إلى الصفحة الرئيسية.</p>
          <button className="btn full" onClick={() => reset()}>إعادة المحاولة</button>
          <Link className="text-btn" href="/">العودة إلى الرئيسية</Link>
        </div>
      </section>
      <footer className="footer">FLOQ — فلوك</footer>
    </main>
  );
}

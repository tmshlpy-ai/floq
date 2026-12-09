import Link from "next/link";

export default function NotFound() {
  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="mark">F</span>SMART TEST</Link>
        <span className="pill">صفحة غير موجودة</span>
      </header>
      <section className="auth-wrap">
        <div className="auth-card" style={{ textAlign: "center" }}>
          <span className="feature-icon" style={{ margin: "0 auto" }}>🔎</span>
          <span className="eyebrow">خطأ 404</span>
          <h1>لم نعثر على هذه الصفحة</h1>
          <p className="muted">قد يكون الرابط غير صحيح أو أن الصفحة نُقلت.</p>
          <Link className="btn full" href="/">العودة إلى الصفحة الرئيسية</Link>
        </div>
      </section>
      <footer className="footer">SMART TEST — اختبر بذكاء</footer>
    </main>
  );
}

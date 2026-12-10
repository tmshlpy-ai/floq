"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="ar" dir="rtl">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", padding: 20, background: "#f5f7fc", color: "#172747", fontFamily: "Arial, sans-serif" }}>
        <main style={{ width: "min(100%, 460px)", padding: 28, borderRadius: 22, background: "#fff", boxShadow: "0 15px 50px #17274718", textAlign: "center" }}>
          <div style={{ fontSize: 42 }}>🛠️</div>
          <h1>حدث خطأ في تشغيل المنصة</h1>
          <p style={{ lineHeight: 1.9, color: "#65728a" }}>يمكنك محاولة تشغيل الصفحة مرة أخرى. لم نحذف حسابك أو بياناتك.</p>
          <button onClick={() => reset()} style={{ border: 0, borderRadius: 12, padding: "13px 22px", background: "#3658bd", color: "#fff", fontWeight: 800, cursor: "pointer" }}>إعادة المحاولة</button>
        </main>
      </body>
    </html>
  );
}

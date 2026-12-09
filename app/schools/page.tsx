import type { Metadata } from "next";
import Link from "next/link";
import SchoolsDirectoryClient from "./directory-client";

const publicBaseUrl = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.GITHUB_PAGES === "true" ? "https://tmshlpy-ai.github.io/floq/smart-test/" : "https://smart-test-unified.vercel.app/")).replace(/\/$/, "");

export const metadata: Metadata = {
  title: "دليل المدارس المصرية حسب المحافظة",
  description: "دليل المدارس التي تم التحقق من بياناتها ومصادرها الرسمية في محافظات مصر، مع توضيح المحافظات التي ما زالت بياناتها قيد الاستكمال.",
  alternates: { canonical: publicBaseUrl + "/schools/" },
  openGraph: { title: "دليل المدارس المصرية | SMART TEST", description: "ابحث في بيانات المدارس المعتمدة حسب المحافظة والإدارة التعليمية.", url: publicBaseUrl + "/schools/", siteName: "SMART TEST | اختبر بذكاء", locale: "ar_EG", type: "website" },
};

export default function SchoolsDirectoryPage() {
  return <main className="shell schools-page">
    <header className="topbar"><Link className="brand" href="/"><span className="mark">S</span>SMART TEST</Link><Link className="pill" href="/">الرئيسية</Link></header>
    <section className="page-head"><span className="eyebrow">دليل المؤسسات التعليمية</span><h1>دليل المدارس المصرية</h1><p className="muted">ابحث حسب المحافظة والإدارة التعليمية ونوع المدرسة. لا تظهر في الدليل إلا السجلات التي اجتازت التحقق من مصدرها.</p></section>
    <SchoolsDirectoryClient />
    <section className="schools-source-note" aria-labelledby="schools-official-sources">
      <h2 id="schools-official-sources">مصادر رسمية للبحث في المحافظات الأخرى</h2>
      <p>نعرض داخل اختبر بذكاء السجلات التي تحققنا منها فقط. أضفنا بجانبها إجماليات المدارس حسب كل محافظة من كتاب الإحصاء السنوي الرسمي للوزارة للعام 2025/2026؛ هذه الأرقام إحصائية ولا تتضمن أسماء المدارس أو اعتماد سجلاتها الفردية.</p>
      <div className="schools-official-links">
        <a href="https://emis.gov.eg/statistics/books/2025-2026/pdf/ch2.pdf" target="_blank" rel="noopener noreferrer">إحصاء الوزارة الرسمي: المدارس والفصول حسب المحافظات 2025/2026</a>
        <a href="https://search.emis.gov.eg/" target="_blank" rel="noopener noreferrer">الدليل العام للمدارس المصرية – مركز معلومات الوزارة</a>
        <a href="https://kfsedu.gov.eg/schools" target="_blank" rel="noopener noreferrer">دليل المدارس الرسمي – مديرية كفر الشيخ</a>
      </div>
    </section>
    <footer className="footer"><Link href="/">العودة إلى اختبر بذكاء</Link> · <Link href="/support/">الإبلاغ عن خطأ في بيانات الدليل</Link></footer>
  </main>;
}

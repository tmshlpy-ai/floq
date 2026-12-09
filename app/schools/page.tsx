import type { Metadata } from "next";
import Link from "next/link";
import SchoolsDirectoryClient from "./directory-client";

export const metadata: Metadata = {
  title: "دليل المدارس المصرية حسب المحافظة",
  description: "دليل المدارس التي تم التحقق من بياناتها ومصادرها الرسمية في محافظات مصر، مع توضيح المحافظات التي ما زالت بياناتها قيد الاستكمال.",
  alternates: { canonical: "https://tmshlpy-ai.github.io/floq/schools/" },
  openGraph: { title: "دليل المدارس المصرية | FLOQ", description: "ابحث في بيانات المدارس المعتمدة حسب المحافظة والإدارة التعليمية.", url: "https://tmshlpy-ai.github.io/floq/schools/", siteName: "FLOQ | فلوك", locale: "ar_EG", type: "website" },
};

export default function SchoolsDirectoryPage() {
  return <main className="shell schools-page">
    <header className="topbar"><Link className="brand" href="/"><span className="mark">F</span>FLOQ</Link><Link className="pill" href="/">الرئيسية</Link></header>
    <section className="page-head"><span className="eyebrow">دليل المؤسسات التعليمية</span><h1>دليل المدارس المصرية</h1><p className="muted">ابحث حسب المحافظة والإدارة التعليمية ونوع المدرسة. لا تظهر في الدليل إلا السجلات التي اجتازت التحقق من مصدرها.</p></section>
    <SchoolsDirectoryClient />
    <footer className="footer"><Link href="/">العودة إلى فلوك</Link> · <Link href="/support/">الإبلاغ عن خطأ في بيانات الدليل</Link></footer>
  </main>;
}

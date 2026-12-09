import type { Metadata } from "next";
import Link from "next/link";
import SchoolsDirectoryClient from "./directory-client";

export const metadata: Metadata = {
  title: "دليل المدارس المصرية حسب المحافظة",
  description: "دليل المدارس التي تم التحقق من بياناتها ومصادرها الرسمية في محافظات مصر، مع توضيح المحافظات التي ما زالت بياناتها قيد الاستكمال.",
  alternates: { canonical: "https://tmshlpy-ai.github.io/floq/schools/" },
  openGraph: { title: "دليل المدارس المصرية | FLOQ", description: "ابحث في بيانات المدارس المعتمدة حسب المحافظة والإدارة التعليمية.", url: "https://tmshlpy-ai.github.io/floq/schools/", siteName: "FLOQ | فلوك", locale: "ar_EG", type: "website" },
};


const governorateDirectoryLinks = [
  ["القاهرة","cairo"],["الجيزة","giza"],["الإسكندرية","alexandria"],["القليوبية","qalyubia"],
  ["الشرقية","sharqia"],["الدقهلية","dakahlia"],["الغربية","gharbia"],["المنوفية","menoufia"],
  ["البحيرة","beheira"],["كفر الشيخ","kafr-el-sheikh"],["دمياط","damietta"],["بورسعيد","port-said"],
  ["الإسماعيلية","ismailia"],["السويس","suez"],["شمال سيناء","north-sinai"],["جنوب سيناء","south-sinai"],
  ["بني سويف","beni-suef"],["الفيوم","fayoum"],["المنيا","minya"],["أسيوط","assiut"],
  ["سوهاج","sohag"],["قنا","qena"],["الأقصر","luxor"],["أسوان","aswan"],
  ["البحر الأحمر","red-sea"],["الوادي الجديد","new-valley"],["مطروح","matrouh"],
] as const;

export default function SchoolsDirectoryPage() {
  return <main className="shell schools-page">
    <header className="topbar"><Link className="brand" href="/"><span className="mark">F</span>FLOQ</Link><Link className="pill" href="/">الرئيسية</Link></header>
    <section className="page-head"><span className="eyebrow">دليل المؤسسات التعليمية</span><h1>دليل المدارس المصرية</h1><p className="muted">ابحث حسب المحافظة والإدارة التعليمية ونوع المدرسة. لا تظهر في الدليل إلا السجلات التي اجتازت التحقق من مصدرها.</p></section>
    <SchoolsDirectoryClient />
    <section className="schools-external-directory" aria-labelledby="external-governorate-directories">
      <h2 id="external-governorate-directories">دليل استرشادي لمدارس المحافظات الـ27</h2>
      <p>السجلات المعروضة داخل فلوك تظل مقتصرة على المدارس التي تحققنا من مصادرها الرسمية. ولتوسيع البحث عن مدارس الإعدادية والثانوية في المحافظات الأخرى، نوفر روابط مباشرة إلى دليل مستقل يعلن أن بياناته استرشادية ومبنية على بيانات نتائج الشهادات، وليس جهة حكومية.</p>
      <div className="schools-external-grid">
        {governorateDirectoryLinks.map(([name, slug]) => <a key={slug} href={`https://madrsa.online/${slug}/`} target="_blank" rel="noopener noreferrer">{name}<span>فتح الدليل ↗</span></a>)}
      </div>
      <div className="schools-external-actions">
        <a href="https://madrsa.online/" target="_blank" rel="noopener noreferrer">الدليل المستقل الشامل للمدارس الإعدادية والثانوية</a>
        <a href="https://search.emis.gov.eg/" target="_blank" rel="noopener noreferrer">البحث الرسمي في دليل وزارة التربية والتعليم</a>
      </div>
      <p className="tiny">ملاحظة: الدليل المستقل لا يغطي كل أنواع المدارس أو المراحل بالضرورة، ولا ننسخ سجلاته إلى قاعدة بيانات فلوك على أنها موثقة. المرجع الرسمي النهائي هو دليل الوزارة والمديرية التعليمية المختصة.</p>
    </section>
    <section className="schools-source-note" aria-labelledby="schools-official-sources">
      <h2 id="schools-official-sources">مصادر رسمية للبحث في المحافظات الأخرى</h2>
      <p>نعرض داخل فلوك السجلات التي تحققنا منها فقط. أضفنا بجانبها إجماليات المدارس حسب كل محافظة من كتاب الإحصاء السنوي الرسمي للوزارة للعام 2025/2026؛ هذه الأرقام إحصائية ولا تتضمن أسماء المدارس أو اعتماد سجلاتها الفردية.</p>
      <div className="schools-official-links">
        <a href="https://emis.gov.eg/statistics/books/2025-2026/pdf/ch2.pdf" target="_blank" rel="noopener noreferrer">إحصاء الوزارة الرسمي: المدارس والفصول حسب المحافظات 2025/2026</a>
        <a href="https://search.emis.gov.eg/" target="_blank" rel="noopener noreferrer">الدليل العام للمدارس المصرية – مركز معلومات الوزارة</a>
        <a href="https://kfsedu.gov.eg/schools" target="_blank" rel="noopener noreferrer">دليل المدارس الرسمي – مديرية كفر الشيخ</a>
      </div>
    </section>
    <footer className="footer"><Link href="/">العودة إلى فلوك</Link> · <Link href="/support/">الإبلاغ عن خطأ في بيانات الدليل</Link></footer>
  </main>;
}

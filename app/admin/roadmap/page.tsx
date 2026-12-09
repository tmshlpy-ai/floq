"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { adminSupabase as supabase } from "../../../lib/supabase";

const done = [
 "فصل بوابات الطالب والمعلم والإدارة مع جلسات دخول مستقلة.",
 "إعادة تصميم الواجهات الثلاثة بنظام بصري موحد ومتجاوب وشريط تنقل جانبي على سطح المكتب.",
 "تسجيل الطالب المتدرج للمدرسة أو الجامعة مع بيانات المرحلة/الكلية/الفرقة.",
 "حفظ الجلسة وتسجيل الدخول المستمر بدل طلب تسجيل الدخول في كل زيارة.",
 "عزل محتوى الجامعات والاختبارات حسب الجامعة والفرقة الجامعية.",
 "إتاحة قراءة بنوك وأسئلة واختبارات الجامعة للمعلم المعيّن عليها، مع منع رؤية بيانات الجامعات الأخرى.",
 "عزل الاختبارات المدرسية حسب المرحلة التعليمية.",
 "محرك الأسئلة يدعم الاختيار من متعدد والصح والخطأ والإجابة القصيرة والمقالي والتوصيل وملء الفراغ والترتيب والاختيار المتعدد.",
 "دعم التصحيح الآلي للأسئلة الموضوعية والتصحيح اليدوي للأسئلة المقالية/القصيرة وفق إعداد السؤال.",
 "لوحات الطالب للامتحانات والنتائج والتقدم، ولوحات المعلم للفصول والطلاب والمحاولات والتقارير.",
 "إدارة الدروس والواجبات والموارد والفيديوهات والجداول والتحديات والتقييمات العملية من أدوات المعلم.",
 "بوابة ولي الأمر وربط الطالب بولي الأمر عبر آلية ربط آمنة داخل المنصة.",
 "دليل مؤسسات وكليات علوم الرياضة وإدارة ربط المعلمين بالجامعة.",
 "إدارة المقررات الجامعية من لوحة الإدارة مع مصدر وتوثيق لكل مقرر.",
 "صفحة أرشيف الامتحانات السابقة داخل بوابة الطالب.",
 "اختبار 50 سؤالًا لبنها أولى، واختبار 50 سؤالًا لبني سويف أولى.",
 "اختبار تشخيصي من 50 سؤالًا لكل من الابتدائي والإعدادي والثانوي.",
 "لوحة إدارة لبنوك الأسئلة والاختبارات وحالة النشر.",
 "إضافة رابط Google NotebookLM وموجّه لتحليل الكتب واستخراج أسئلة مع ربطها بالمصدر.",
 "توثيق أولي لدراسة التوسع العربي في ملف بحث مستقل."
];
const pending = [
 "استيراد دليل المدارس المصرية كاملًا من مصدر رسمي؛ جدول المدارس الحالي لم يُملأ بعد.",
 "ربط كل صف مدرسي بنسخة منهج 2026/2027 ومواد كل نوع مدرسة (حكومي/لغات/دولي/أزهري/فني).",
 "إضافة امتحان منهجي 50 سؤالًا لكل صف دراسي على حدة، بعد اعتماد الكتب والمقررات الرسمية؛ الاختبارات المدرسية الحالية تشخيصية عامة.",
 "استكمال الخطط الدراسية الرسمية لباقي كليات علوم الرياضة؛ المتاح حاليًا 26 مقررًا لبنها و8 مقررات لبني سويف.",
 "التحقق من الخطة النهائية لبنها للعام 2026/2027؛ الدليل التفصيلي المتاح 2023/2024 مع جداول 2025/2026.",
 "تجميع كل أوراق الامتحانات التاريخية لكل الجامعات والسنوات؛ الأرشيف المتاح حاليًا من بنها وكفر الشيخ وأسيوط، وبعض صفحات بنها نماذج إجابات لا أوراق أسئلة كاملة.",
 "تحليل كتب فعلية واستخراج أسئلة بعد رفع ملفات قانونية؛ NotebookLM غير متصل بحساب المستخدم، والموجود حاليًا رابط وموجّه استخدام فقط.",
 "تعيين المعلمين الفعليين على الجامعات/المدارس من لوحة المؤسسات، بعد مراجعة بيانات كل حساب.",
 "اختبار كل أنواع الأسئلة والتصحيح الآلي/اليدوي واستيراد ملفات الأسئلة على حسابات طالب ومعلم حقيقية.",
 "اختبارات يدوية على NVDA وEdge وSafari وانقطاع الإنترنت أثناء امتحان حقيقي.",
 "مراجعة إعداد حماية كلمات المرور المسربة في إعدادات Supabase Auth؛ ما زال تحذيرًا أمنيًا.",
 "إرسال خريطة الموقع إلى Google Search Console والتحقق من الفهرسة الفعلية.",
 "اختبار الأداء تحت ضغط مستخدمين متزامنين وعلى أجهزة Android وiPhone وشاشات صغيرة.",
 "اختبار تدفق ولي الأمر وربط الحسابات والتنبيهات وسلامة صلاحيات كل دور من البداية للنهاية.",
 "مراجعة نهائية لكل المتطلبات التاريخية قبل إعلان الاكتمال بنسبة 100%."
];

export default function AdminRoadmapPage(){
 const [allowed,setAllowed]=useState(false),[loading,setLoading]=useState(true),[message,setMessage]=useState("");
 useEffect(()=>{(async()=>{const {data:{user}}=await supabase.auth.getUser();if(!user){setMessage("سجّل الدخول من بوابة الإدارة.");setLoading(false);return;}const {data}=await supabase.from("profiles").select("role").eq("id",user.id).single();setAllowed(data?.role==="admin");if(data?.role!=="admin")setMessage("هذه الصفحة مخصصة لمدير المنصة.");setLoading(false);})();},[]);
 return <main className="shell portal-shell portal-admin">
  <header className="topbar"><Link className="brand" href="/admin/"><span className="mark">F</span>FLOQ</Link><Link className="pill" href="/admin/">العودة إلى لوحة الإدارة</Link></header>
  <section className="page-head portal-hero"><span className="eyebrow">متابعة التطوير</span><h1>مراجعة اكتمال فلوك</h1><p>سجل واضح لما تم تنفيذه وما زال يحتاج مصادر أو اختبارات واعتمادًا قبل إعلان الاكتمال النهائي.</p></section>
  {loading?<section className="panel">جارٍ التحقق من الصلاحيات...</section>:!allowed?<section className="panel">{message}</section>:<>
   <section className="stats portal-stat-grid"><div><strong>{done.length}</strong><span>بنود منفذة</span></div><div><strong>{pending.length}</strong><span>بنود متبقية</span></div><div><strong>5</strong><span>اختبارات 50 سؤالًا</span></div><div><strong>2</strong><span>جامعتان لهما كتالوج مقررات</span></div></section>
   <section className="panel"><h2>تم تنفيذه</h2>{done.map((item,i)=><article className="result-row" key={i}><strong><span className="status-dot status-done">✓</span> {item}</strong></article>)}</section>
   <section className="panel"><h2>المتبقي قبل إعلان الاكتمال</h2>{pending.map((item,i)=><article className="result-row" key={i}><strong><span className="status-dot status-pending">!</span> {item}</strong></article>)}</section>
   <section className="panel"><h2>صفحات الإدارة المرتبطة</h2><div className="admin-tools-grid"><Link className="btn btn-light" href="/admin/institutions/">المؤسسات والمدارس</Link><Link className="btn btn-light" href="/admin/courses/">المقررات الجامعية</Link><Link className="btn btn-light" href="/admin/question-banks/">بنوك الأسئلة والاختبارات</Link><Link className="btn btn-light" href="/admin/health/">صحة المنصة</Link></div></section>
  </>}
  <footer className="footer">FLOQ · سجل الاكتمال والتحقق</footer>
 </main>;
}

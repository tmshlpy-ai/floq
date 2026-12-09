"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { adminSupabase as supabase } from "../../../lib/supabase";
import { verifyOwnerAdminDevice } from "../../../lib/admin-device";

type Bank={id:string;title:string;university_id:string|null;academic_year:number|null;grade_id:string|null;created_at:string};
type Exam={id:string;title:string;status:string;university_id:string|null;academic_year:number|null;target_stage_id:string|null;grade_id:string|null;duration_minutes:number|null;published_at:string|null;exam_questions?:{question_id:string}[]};

export default function AdminQuestionBanksPage(){
 const [allowed,setAllowed]=useState(false),[loading,setLoading]=useState(true),[message,setMessage]=useState("");
 const [banks,setBanks]=useState<Bank[]>([]),[exams,setExams]=useState<Exam[]>([]);
 async function load(){
  setLoading(true);setMessage("");
  const {data:{user}}=await supabase.auth.getUser();
  if(!user){setAllowed(false);setMessage("سجّل الدخول من بوابة الإدارة أولًا.");setLoading(false);return;}
  const deviceCheck=await verifyOwnerAdminDevice(supabase);if(!deviceCheck.ok){setAllowed(false);setMessage("تم رفض الوصول إلى لوحة الإدارة: "+(deviceCheck.error??"تعذر التحقق من الجهاز."));setLoading(false);return;}
  const {data:profile}=await supabase.from("profiles").select("role").eq("id",user.id).single();
  if(profile?.role!=="admin"){setAllowed(false);setMessage("هذه الصفحة مخصصة لمدير المنصة.");setLoading(false);return;}
  setAllowed(true);
  const [b,e]=await Promise.all([
   supabase.from("question_banks").select("id,title,university_id,academic_year,grade_id,created_at").order("created_at",{ascending:false}),
   supabase.from("exams").select("id,title,status,university_id,academic_year,target_stage_id,grade_id,duration_minutes,published_at,exam_questions(question_id)").order("created_at",{ascending:false})
  ]);
  if(b.error||e.error)setMessage("تعذر تحميل بنوك الأسئلة والاختبارات: "+(b.error?.message||e.error?.message));
  setBanks((b.data??[]) as Bank[]);setExams((e.data??[]) as Exam[]);setLoading(false);
 }
 useEffect(()=>{void load();},[]);
 async function setStatus(exam:Exam,next:"published"|"draft"){
  const {error}=await supabase.from("exams").update({status:next,published_at:next==="published"?new Date().toISOString():null}).eq("id",exam.id);
  if(error){setMessage("تعذر تحديث الاختبار: "+error.message);return;}
  setExams(old=>old.map(item=>item.id===exam.id?{...item,status:next,published_at:next==="published"?new Date().toISOString():null}:item));
 }
 const scope=(item:{university_id:string|null;academic_year:number|null;target_stage_id?:string|null;grade_id?:string|null})=>{
  if(item.university_id)return "جامعة مرتبطة · الفرقة "+(item.academic_year??"غير محددة");
  if(item.target_stage_id)return "اختبار مرحلة مدرسية";
  if(item.grade_id)return "اختبار صف دراسي";
  return "محتوى عام";
 };
 return <main className="shell portal-shell portal-admin">
  <header className="topbar"><Link className="brand" href="/admin/"><span className="mark">F</span>FLOQ</Link><Link className="pill" href="/admin/">العودة إلى لوحة الإدارة</Link></header>
  <section className="page-head portal-hero"><span className="eyebrow">حوكمة المحتوى</span><h1>بنوك الأسئلة والاختبارات</h1><p>مراجعة المحتوى المنشور ونطاق الجامعة أو المرحلة وعدد الأسئلة قبل المتابعة.</p></section>
  {!allowed?<section className="panel"><p>{loading?"جارٍ التحقق من صلاحية المدير...":message}</p></section>:<>
   {message&&<section className="notice">{message}</section>}
   <section className="stats portal-stat-grid"><div><strong>{banks.length}</strong><span>بنوك أسئلة</span></div><div><strong>{exams.length}</strong><span>اختبارات</span></div><div><strong>{exams.filter(x=>x.status==="published").length}</strong><span>اختبارات منشورة</span></div><div><strong>{exams.reduce((n,x)=>n+(x.exam_questions?.length??0),0)}</strong><span>سؤال مرتبط بالاختبارات</span></div></section>
   <section className="panel"><div className="row-between"><h2>بنوك الأسئلة ({banks.length})</h2><button className="btn btn-light" onClick={()=>void load()} disabled={loading}>تحديث</button></div>
    {loading?<p className="muted">جارٍ التحميل...</p>:banks.map(bank=><article className="result-row" key={bank.id}><div><strong>{bank.title}</strong><p className="tiny">{scope(bank)} · أُنشئ {new Date(bank.created_at).toLocaleDateString("ar-EG")}</p></div><span className="subject-tag">بنك محفوظ</span></article>)}
   </section>
   <section className="panel"><h2>الاختبارات المنشورة والمسودات ({exams.length})</h2>
    {loading?<p className="muted">جارٍ التحميل...</p>:exams.map(exam=><article className="result-row" key={exam.id}><div><strong>{exam.title}</strong><p className="tiny">{scope(exam)} · {exam.exam_questions?.length??0} سؤال · {exam.duration_minutes??"—"} دقيقة</p><p className="tiny">{exam.published_at?"تاريخ النشر: "+new Date(exam.published_at).toLocaleDateString("ar-EG"):"غير منشور"}</p></div><div className="row-between"><span className="subject-tag">{exam.status==="published"?"منشور":"مسودة"}</span><button className="btn btn-light" onClick={()=>void setStatus(exam,exam.status==="published"?"draft":"published")}>{exam.status==="published"?"إلغاء النشر":"نشر الاختبار"}</button></div></article>)}
   </section>
  </>}
  <footer className="footer">FLOQ · إدارة بنوك الأسئلة والاختبارات</footer>
 </main>;
}

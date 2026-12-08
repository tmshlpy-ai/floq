"use client";
import Link from "next/link";
import {useEffect,useMemo,useState} from "react";
import type {User} from "@supabase/supabase-js";
import {supabase} from "../../../lib/supabase";
import {toCsv,percentage} from "../../../lib/learning";

type Attempt={
 score:number|null;
 max_score:number|null;
 status:string;
 submitted_at:string|null;
 student_id:string;
 student:{display_name:string}|null
};
type Exam={id:string;title:string;attempts:Attempt[]};
type Period="all"|"30"|"90";

export default function TeacherReports(){
 const [user,setUser]=useState<User|null>(null);
 const [rows,setRows]=useState<Exam[]>([]);
 const [period,setPeriod]=useState<Period>("all");
 const [msg,setMsg]=useState("جارٍ تجهيز التقرير...");
 const [busy,setBusy]=useState(false);

 useEffect(()=>{
  let active=true;
  supabase.auth.getUser().then(({data})=>{
   if(!active)return;
   setUser(data.user??null);
   if(data.user)void load(data.user.id);
   else setMsg("سجّل الدخول من بوابة المعلم.");
  });
  return()=>{active=false;};
 },[]);

 async function load(id:string){
  setBusy(true);
  const {data,error}=await supabase.from("exams")
   .select("id,title,attempts(score,max_score,status,submitted_at,student_id,student:profiles!attempts_student_id_fkey(display_name))")
   .eq("teacher_id",id).order("created_at",{ascending:false});
  if(error){setMsg("تعذر تحميل التقرير: "+error.message);setBusy(false);return;}
  setRows((data??[]) as unknown as Exam[]);
  setMsg("");
  setBusy(false);
 }

 const filtered=useMemo(()=>{
  const cutoff=period==="all"?null:Date.now()-Number(period)*24*60*60*1000;
  return rows.map(exam=>({
   ...exam,
   attempts:exam.attempts.filter(a=>{
    if(!cutoff)return true;
    if(!a.submitted_at)return false;
    return new Date(a.submitted_at).getTime()>=cutoff;
   })
  })).filter(exam=>exam.attempts.length>0);
 },[rows,period]);

 const allAttempts=filtered.flatMap(e=>e.attempts);
 const graded=allAttempts.filter(a=>a.status==="graded"&&percentage(a.score,a.max_score)!==null);
 const average=graded.length?graded.reduce((sum,a)=>sum+(percentage(a.score,a.max_score)??0),0)/graded.length:null;
 const passed=graded.filter(a=>(percentage(a.score,a.max_score)??0)>=60).length;
 const students=new Set(allAttempts.map(a=>a.student_id)).size;
 const examComparison=filtered.map(e=>{
  const scored=e.attempts.filter(a=>a.status==="graded"&&percentage(a.score,a.max_score)!==null);
  const mean=scored.length?scored.reduce((sum,a)=>sum+(percentage(a.score,a.max_score)??0),0)/scored.length:null;
  return {id:e.id,title:e.title,total:e.attempts.length,graded:scored.length,average:mean};
 }).sort((a,b)=>(b.average??-1)-(a.average??-1));

 const exportCsv=()=>{
  const data=[["الاختبار","اسم الطالب","معرف الطالب","الحالة","الدرجة","من","النسبة المئوية","تاريخ التسليم"]];
  filtered.forEach(e=>e.attempts.forEach(a=>data.push([
   e.title,a.student?.display_name??"",a.student_id,a.status,
   String(a.score??""),String(a.max_score??""),
   String(percentage(a.score,a.max_score)??""),a.submitted_at??""
  ])));
  const blob=new Blob([toCsv(data)],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;a.download="floq-comparison-report.csv";a.click();
  URL.revokeObjectURL(url);
 };

 return <main className="shell">
  <header className="topbar"><Link className="brand" href="/teacher/">FLOQ · المعلم</Link><Link className="pill" href="/teacher/">العودة للبوابة</Link></header>
  <section className="page-head"><span className="eyebrow">التقارير والتحليلات</span><h1>تقارير مقارنة نتائج الطلاب</h1><p className="muted">قارن أداء الاختبارات خلال فترة زمنية، وصدّر النتائج أو اطبع التقرير بصيغة PDF من المتصفح.</p></section>
  {msg&&<section className="notice" role="status">{msg}</section>}
  {user&&<>
   <section className="panel">
    <div className="row-between"><div><h2>الفترة الزمنية</h2><p className="tiny">يعتمد التقرير على المحاولات التي تم تسليمها خلال الفترة المحددة.</p></div>
     <select className="field" aria-label="الفترة الزمنية للتقرير" value={period} onChange={e=>setPeriod(e.target.value as Period)}>
      <option value="all">كل الفترات</option><option value="30">آخر 30 يومًا</option><option value="90">آخر 90 يومًا</option>
     </select>
    </div>
    <div className="stats report-summary">
     <div><strong>{allAttempts.length}</strong><span>المحاولات المسلّمة</span></div>
     <div><strong>{graded.length}</strong><span>النتائج المصححة</span></div>
     <div><strong>{students}</strong><span>الطلاب</span></div>
     <div><strong>{average===null?"—":average.toFixed(1)+"%"}</strong><span>متوسط الأداء</span></div>
    </div>
    <p className="muted">اجتازوا 60% فأكثر: {passed} من {graded.length} نتيجة مصححة.</p>
    <div className="row-between"><button className="btn btn-light" onClick={exportCsv} disabled={!allAttempts.length}>تصدير CSV للنتائج المعروضة</button><button className="btn" onClick={()=>window.print()} disabled={!allAttempts.length}>طباعة / حفظ PDF</button></div>
   </section>
   <section className="panel">
    <h2>مقارنة متوسط الأداء حسب الاختبار</h2>
    {examComparison.length?examComparison.map(e=><article className="report-item" key={e.id}>
     <div className="report-meta"><strong>{e.title}</strong><strong>{e.average===null?"—":e.average.toFixed(1)+"%"}</strong></div>
     <div className="report-track"><div className="report-fill" style={{width:Math.min(100,Math.max(0,e.average??0))+"%"}}/></div>
     <p className="tiny">{e.total} محاولة مسلّمة · {e.graded} نتيجة مصححة</p>
    </article>):<p className="muted">لا توجد نتائج مسلّمة في الفترة المختارة.</p>}
   </section>
   <section className="panel">
    <h2>تفاصيل النتائج ({allAttempts.length})</h2>
    {filtered.map(e=><section key={e.id}><h3>{e.title}</h3>{e.attempts.map((a,i)=><article className="result-row" key={e.id+"-"+a.student_id+"-"+i}>
     <div><strong>{a.student?.display_name??"طالب"}</strong><p className="tiny">{a.status==="graded"?"تم التصحيح":a.status} · {a.submitted_at?new Date(a.submitted_at).toLocaleString("ar-EG"):"—"}</p></div>
     <strong>{percentage(a.score,a.max_score)===null?"—":percentage(a.score,a.max_score)+"%"}</strong>
    </article>)}</section>)}
    {!filtered.length&&<p className="muted">لا توجد بيانات ضمن الفترة المختارة.</p>}
   </section>
  </>}
  <style>{`@media print { .topbar,.footer,button,.pill,select { display:none !important; } body { background:#fff !important; } .shell { max-width:100% !important; padding:0 !important; } .panel { box-shadow:none !important; border:1px solid #bbb !important; break-inside:avoid; } }`}</style>
  <footer className="footer">FLOQ · تقارير المعلم</footer>
 </main>;
}

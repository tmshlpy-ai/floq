"use client";
import Link from "next/link";
import { useEffect,useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../../../lib/supabase";
import { summarizeAttempts,percentage } from "../../../lib/learning";
type Row={id:string;exam_id:string;score:number|null;max_score:number|null;status:string;submitted_at:string|null;exams:{title:string}|null};
export default function StudentInsights(){
 const [user,setUser]=useState<User|null>(null); const [rows,setRows]=useState<Row[]>([]); const [message,setMessage]=useState("جارٍ تحميل التحليلات...");
 useEffect(()=>{supabase.auth.getUser().then(({data})=>{setUser(data.user??null); if(!data.user)setMessage("سجّل الدخول من بوابة الطالب لعرض تحليلاتك."); else void load(data.user.id);});},[]);
 async function load(id:string){const {data,error}=await supabase.from("attempts").select("id,exam_id,score,max_score,status,submitted_at,exams(title)").eq("student_id",id).order("started_at",{ascending:false}).limit(100); if(error){setMessage("تعذر تحميل التحليلات: "+error.message);return;} setRows((data??[]) as unknown as Row[]);setMessage("");}
 const stats=summarizeAttempts(rows);
 return <main className="shell"><header className="topbar"><Link className="brand" href="/student/">FLOQ · الطالب</Link><Link className="pill" href="/student/">العودة للبوابة</Link></header><section className="page-head"><span className="eyebrow">لوحة الأداء</span><h1>تحليلات تقدّمك</h1><p className="muted">ملخص نتائج محاولاتك المسجلة في قاعدة البيانات.</p></section>{message&&<section className="notice">{message}</section>}{user&&<><section className="stats student-stats"><div><strong>{stats.total}</strong><span>كل المحاولات</span></div><div><strong>{stats.average===null?"—":stats.average+"%"}</strong><span>متوسط النتائج</span></div><div><strong>{stats.best===null?"—":stats.best+"%"}</strong><span>أفضل نتيجة</span></div><div><strong>{stats.passed}</strong><span>نتائج 60% فأكثر</span></div></section><section className="panel"><h2>سجل الأداء</h2>{rows.length?rows.map(r=><article className="result-row" key={r.id}><div><strong>{r.exams?.title??"اختبار"}</strong><p className="tiny">{r.submitted_at?new Date(r.submitted_at).toLocaleString("ar-EG"):"محاولة جارية"} · {r.status==="graded"?"تم التصحيح":r.status==="in_progress"?"قيد التنفيذ":r.status}</p></div><strong>{percentage(r.score,r.max_score)===null?"—":percentage(r.score,r.max_score)+"%"}</strong></article>):<p className="muted">لا توجد محاولات مسجلة بعد.</p>}</section></>}<footer className="footer">FLOQ · تحليلات الطالب</footer></main>;
}

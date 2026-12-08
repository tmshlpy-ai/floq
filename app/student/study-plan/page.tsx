"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../../../lib/supabase";

type Assignment = { id:string; title:string; due_at:string|null; subjects:{name:string}|null };
type Resource = { id:string; title:string; resource_type:string; published_at:string|null; subjects:{name:string}|null };
type Topic = { topic_name:string; subject_name:string; weak_count:number; accuracy_percent:number };
type Task = { id:string; title:string; detail:string; href:string; kind:string; priority:number };

export default function StudentStudyPlan() {
  const [user,setUser]=useState<User|null>(null);
  const [tasks,setTasks]=useState<Task[]>([]);
  const [done,setDone]=useState<string[]>([]);
  const [message,setMessage]=useState("جارٍ إعداد خطتك...");
  const [loading,setLoading]=useState(true);

  const load=useCallback(async(current:User)=>{
    setLoading(true); setMessage("");
    const [assignmentResult,submissionResult,resourceResult,topicResult,examResult,completionResult]=await Promise.all([
      supabase.from("assignments").select("id,title,due_at,subjects(name)").eq("is_published",true).order("due_at",{ascending:true}).limit(100),
      supabase.from("assignment_submissions").select("assignment_id").eq("student_id",current.id),
      supabase.from("learning_resources").select("id,title,resource_type,published_at,subjects(name)").eq("is_published",true).order("published_at",{ascending:false}).limit(20),
      supabase.rpc("student_learning_insights"),
      supabase.from("exams").select("id,title,subjects(name)").eq("status","published").not("published_at","is",null).order("created_at",{ascending:false}).limit(10),
      supabase.from("student_task_completions").select("task_key").eq("student_id",current.id)
    ]);
    const profile=await supabase.from("profiles").select("role").eq("id",current.id).single();
    if(profile.error||profile.data?.role!=="student"){setTasks([]);setMessage("هذه الخطة متاحة لحساب الطالب فقط.");setLoading(false);return;}
    const errors=[assignmentResult.error,submissionResult.error,resourceResult.error,topicResult.error,examResult.error,completionResult.error].filter(Boolean);
    const submitted=new Set((submissionResult.data??[]).map(x=>x.assignment_id));
    const assignments=((assignmentResult.data??[]) as unknown as Assignment[]).filter(a=>!submitted.has(a.id));
    const resources=(resourceResult.data??[]) as unknown as Resource[];
    const topics=(topicResult.data??[]) as Topic[];
    const exams=(examResult.data??[]) as unknown as Array<{id:string;title:string;subjects:{name:string}|null}>;
    const next:Task[]=[];
    assignments.slice(0,3).forEach(a=>next.push({id:"assignment-"+a.id,title:"حل واجب: "+a.title,detail:(a.subjects?.name??"مادة دراسية")+(a.due_at?" · آخر موعد "+new Date(a.due_at).toLocaleDateString("ar-EG"):""),href:"/student/learning/",kind:"واجب",priority:a.due_at?new Date(a.due_at).getTime():Number.MAX_SAFE_INTEGER}));
    topics.filter(t=>Number(t.weak_count)>0).slice(0,3).forEach(t=>next.push({id:"topic-"+t.topic_name+"-"+t.subject_name,title:"راجع: "+t.topic_name,detail:t.subject_name+" · "+t.weak_count+" إجابة تحتاج مراجعة · دقة "+Number(t.accuracy_percent).toFixed(0)+"%",href:"/student/insights/",kind:"مراجعة",priority:Date.now()+1}));
    resources.slice(0,2).forEach(r=>next.push({id:"lesson-"+r.id,title:"ذاكر درس: "+r.title,detail:(r.subjects?.name??"محتوى تعليمي")+" · "+(r.resource_type==="video"?"فيديو":r.resource_type==="pdf"?"ملف":"درس"),href:"/student/learning/",kind:"درس",priority:Date.now()+2}));
    if(exams[0])next.push({id:"exam-"+exams[0].id,title:"تدرّب على اختبار: "+exams[0].title,detail:exams[0].subjects?.name??"اختبار متاح",href:"/student/",kind:"اختبار",priority:Date.now()+3});
    setTasks(next.sort((a,b)=>a.priority-b.priority).slice(0,8));
    setDone((completionResult.data??[]).map(row=>row.task_key));
    if(errors.length)setMessage("تم إعداد الخطة من البيانات المتاحة، لكن تعذر تحميل بعض الأقسام. حدّث الصفحة للمحاولة مرة أخرى.");
    else if(!next.length)setMessage("لا توجد مهام جديدة حاليًا. ستظهر هنا الواجبات والدروس والتدريبات المناسبة عند توفرها.");
    setLoading(false);
  },[]);

  useEffect(()=>{
    let active=true;
    supabase.auth.getUser().then(({data})=>{
      if(!active)return;
      if(!data.user){setMessage("سجّل الدخول من بوابة الطالب لعرض خطة مذاكرتك.");setLoading(false);return;}
      setUser(data.user);
      void load(data.user);
    });
    return()=>{active=false};
  },[load]);

  async function toggle(id:string){
    if(!user)return;
    const wasDone=done.includes(id);
    setMessage("");
    const result=wasDone
      ? await supabase.from("student_task_completions").delete().eq("student_id",user.id).eq("task_key",id)
      : await supabase.from("student_task_completions").upsert({student_id:user.id,task_key:id},{onConflict:"student_id,task_key"});
    if(result.error){setMessage("تعذر حفظ إنجاز المهمة على الخادم. حاول مرة أخرى.");return;}
    setDone(old=>wasDone?old.filter(x=>x!==id):[...old,id]);
    await supabase.from("student_activity_events").insert({student_id:user.id,event_type:wasDone?"task_uncompleted":"task_completed",metadata:{task_key:id}});
  }
  const completed=tasks.filter(t=>done.includes(t.id)).length;
  const percent=tasks.length?Math.round(completed/tasks.length*100):0;

  return <main className="shell">
    <a className="skip-link" href="#study-plan-content">تخطي إلى الخطة</a>
    <header className="topbar"><Link className="brand" href="/student/">FLOQ · الطالب</Link><nav className="student-nav" aria-label="روابط الطالب"><Link href="/student/learning/">مركز التعلم</Link><Link href="/student/insights/">تحليلاتي</Link></nav></header>
    <section className="page-head"><span className="eyebrow">خطوة صغيرة كل يوم</span><h1>خطة مذاكرتي</h1><p className="muted">خطة يومية تُرتّب الواجبات والدروس والموضوعات التي تحتاج إلى مراجعة بناءً على بياناتك المسجلة.</p></section>
    {message&&<section className="notice" role="status" aria-live="polite">{message}</section>}
    {!user?<section className="panel"><strong>تسجيل الدخول مطلوب</strong><p><Link className="btn" href="/student/">افتح بوابة الطالب</Link></p></section>:<section id="study-plan-content" className="panel">
      <div className="row-between"><div><h2>إنجاز اليوم</h2><p className="muted">{completed} من {tasks.length} مهام مكتملة</p></div><strong className="plan-percent">{percent}%</strong></div>
      <div className="plan-progress" role="progressbar" aria-label="نسبة إنجاز خطة اليوم" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span style={{width:percent+"%"}}/></div>
      {loading?<p className="muted">جارٍ تحميل المهام...</p>:tasks.length?<div className="plan-list">{tasks.map(task=><article className={"plan-task"+(done.includes(task.id)?" is-done":"")} key={task.id}>
        <label className="plan-check"><input type="checkbox" checked={done.includes(task.id)} onChange={()=>toggle(task.id)} /><span><small>{task.kind}</small><strong>{task.title}</strong><span className="muted">{task.detail}</span></span></label>
        <Link className="btn btn-light" href={task.href}>ابدأ</Link>
      </article>)}</div>:null}
      <p className="tiny">يتم حفظ إنجازاتك في حسابك على الخادم لتظهر عند تسجيل الدخول من جهاز آخر.</p>
      <div className="row-between"><Link className="btn btn-light" href="/student/learning/">كل الدروس والواجبات</Link><Link className="btn btn-light" href="/student/insights/">تحليل نقاط الضعف</Link></div>
    </section>}
    <footer className="footer">FLOQ · خطتك التعليمية</footer>
  </main>;
}

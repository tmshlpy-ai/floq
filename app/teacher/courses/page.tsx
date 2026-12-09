"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { teacherSupabase as supabase } from "../../../lib/supabase";

type Course={id:string;course_name:string;academic_year:number;semester:number|null;course_type:string;source_url:string|null;source_title:string|null;source_status:string;};

export default function TeacherCourseCatalogPage(){
 const [loading,setLoading]=useState(true),[message,setMessage]=useState("");
 const [courses,setCourses]=useState<Course[]>([]);
 const [universityName,setUniversityName]=useState("");
 useEffect(()=>{(async()=>{
  const {data:{user}}=await supabase.auth.getUser();
  if(!user){setMessage("سجّل الدخول من بوابة المعلم أولًا.");setLoading(false);return;}
  const {data:profile,error}=await supabase.from("profiles").select("university_id,universities_directory(university)").eq("id",user.id).single();
  if(error||!profile){setMessage("تعذر قراءة بيانات حساب المعلم.");setLoading(false);return;}
  if(!profile.university_id){setMessage("لم يتم ربط حسابك بجامعة حتى الآن. اطلب من مدير المنصة تعيين جامعتك من إدارة المؤسسات التعليمية.");setLoading(false);return;}
  setUniversityName((profile as any).universities_directory?.university||"الجامعة المرتبطة بحسابك");
  const {data,error:courseError}=await supabase.from("institution_courses").select("id,course_name,academic_year,semester,course_type,source_url,source_title,source_status").eq("university_id",profile.university_id).eq("active",true).order("academic_year").order("semester").order("course_name");
  if(courseError)setMessage("تعذر تحميل المقررات: "+courseError.message);
  setCourses((data??[]) as Course[]);setLoading(false);
 })();},[]);
 const years=[...new Set(courses.map(c=>c.academic_year))].sort((a,b)=>a-b);
 return <main className="shell portal-shell portal-teacher">
  <header className="topbar"><Link className="brand" href="/teacher/"><span className="mark">S</span>SMART TEST</Link><Link className="pill" href="/teacher/">العودة إلى لوحة المعلم</Link></header>
  <section className="page-head portal-hero"><span className="eyebrow">مكتبة المناهج</span><h1>مقررات الجامعة</h1><p>{universityName||"المقررات المرتبطة بحساب المعلم"}</p></section>
  {message&&<section className="notice">{message}</section>}
  {loading?<section className="panel">جارٍ تحميل المقررات...</section>:!courses.length?<section className="panel"><p className="muted">لا توجد مقررات نشطة مسجلة لهذه الجامعة بعد.</p></section>:years.map(year=><section className="panel" key={year}><h2>الفرقة {year}</h2>
   {courses.filter(c=>c.academic_year===year).map(course=><article className="result-row" key={course.id}><div><strong>{course.course_name}</strong><p className="tiny">{course.semester===1?"الفصل الأول":course.semester===2?"الفصل الثاني":course.semester===3?"الفصل الصيفي":"فصل غير محدد"} · {course.course_type==="practical"?"عملي":course.course_type==="mixed"?"نظري وعملي":"نظري"}</p><p className="tiny">المصدر: {course.source_title||"غير محدد"} · حالة التوثيق: {course.source_status}</p>{course.source_url&&<a className="student-inline-link" href={course.source_url} target="_blank" rel="noreferrer">فتح المصدر الرسمي ←</a>}</div></article>)}
  </section>)}
  <section className="panel"><h2>الخطوة التالية</h2><p className="muted">استخدم أسماء المقررات ومصادرها لبناء بنك أسئلة مستقل لكل مقرر، ثم اربط الاختبار بالجامعة والفرقة والفصل. لا تنشر سؤالًا على أنه من امتحان سابق إلا بعد توثيق الورقة الأصلية.</p><Link className="btn btn-light" href="/teacher/">العودة لإنشاء الاختبارات</Link></section>
  <footer className="footer">SMART TEST · مكتبة مقررات المعلم</footer>
 </main>;
}

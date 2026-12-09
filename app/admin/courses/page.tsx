"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { adminSupabase as supabase } from "../../../lib/supabase";
import { verifyOwnerAdminDevice } from "../../../lib/admin-device";

type University = { id: string; university: string };
type Faculty = { id: string; university_id: string; faculty_name: string; branch: string };
type Course = {
  id: string; university_id: string; faculty_id: string | null; academic_year: number;
  semester: number | null; course_name: string; course_type: string; source_url: string | null;
  source_title: string | null; source_status: string; active: boolean;
  universities_directory?: { university: string } | null;
  institution_faculties?: { faculty_name: string; branch: string } | null;
};

export default function AdminCoursesPage() {
  const [isAdmin,setIsAdmin]=useState(false);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [message,setMessage]=useState("");
  const [universities,setUniversities]=useState<University[]>([]);
  const [faculties,setFaculties]=useState<Faculty[]>([]);
  const [courses,setCourses]=useState<Course[]>([]);
  const [universityId,setUniversityId]=useState("");
  const [facultyId,setFacultyId]=useState("");
  const [academicYear,setAcademicYear]=useState("1");
  const [semester,setSemester]=useState("");
  const [courseName,setCourseName]=useState("");
  const [courseType,setCourseType]=useState("theoretical");
  const [sourceUrl,setSourceUrl]=useState("");
  const [sourceStatus,setSourceStatus]=useState("needs_review");

  async function load(){
    setLoading(true);setMessage("");
    const {data:{user}}=await supabase.auth.getUser();
    if(!user){setIsAdmin(false);setLoading(false);setMessage("سجّل الدخول من بوابة المدير أولًا.");return;}
    const deviceCheck=await verifyOwnerAdminDevice(supabase);if(!deviceCheck.ok){setIsAdmin(false);setLoading(false);setMessage("تم رفض الوصول إلى لوحة الإدارة: "+(deviceCheck.error??"تعذر التحقق من الجهاز."));return;}
    const {data:profile}=await supabase.from("profiles").select("role").eq("id",user.id).single();
    if(profile?.role!=="admin"){setIsAdmin(false);setLoading(false);setMessage("هذه الصفحة مخصصة لمدير المنصة.");return;}
    setIsAdmin(true);
    const [u,f,c]=await Promise.all([
      supabase.from("universities_directory").select("id,university").eq("active",true).order("university"),
      supabase.from("institution_faculties").select("id,university_id,faculty_name,branch").eq("active",true).order("faculty_name"),
      supabase.from("institution_courses").select("*,universities_directory(university),institution_faculties(faculty_name,branch)").order("course_name")
    ]);
    if(u.error||f.error||c.error){setMessage("تعذر تحميل دليل المقررات: "+(u.error?.message||f.error?.message||c.error?.message));}
    setUniversities((u.data??[]) as University[]);
    setFaculties((f.data??[]) as Faculty[]);
    setCourses((c.data??[]) as Course[]);
    setLoading(false);
  }
  useEffect(()=>{void load();},[]);

  const visibleFaculties=faculties.filter(item=>!universityId||item.university_id===universityId);

  async function addCourse(){
    if(!universityId||!courseName.trim()){setMessage("اختر الجامعة واكتب اسم المقرر.");return;}
    setSaving(true);setMessage("");
    const {data,error}=await supabase.from("institution_courses").insert({
      university_id:universityId,faculty_id:facultyId||null,academic_year:Number(academicYear),
      semester:semester?Number(semester):null,course_name:courseName.trim(),course_type:courseType,
      source_url:sourceUrl.trim()||null,source_title:"مصدر أدخله مدير المنصة",source_status:sourceStatus
    }).select("id").single();
    setSaving(false);
    if(error){setMessage("تعذر حفظ المقرر: "+error.message);return;}
    setCourseName("");setSourceUrl("");setMessage("تمت إضافة المقرر إلى الدليل.");
    await load();
  }

  async function toggleCourse(course:Course){
    const {error}=await supabase.from("institution_courses").update({active:!course.active,updated_at:new Date().toISOString()}).eq("id",course.id);
    if(error){setMessage("تعذر تحديث حالة المقرر: "+error.message);return;}
    setCourses(old=>old.map(item=>item.id===course.id?{...item,active:!course.active}:item));
  }

  return <main className="shell portal-shell portal-admin">
    <header className="topbar"><Link className="brand" href="/admin/"><span className="mark">F</span>FLOQ</Link><Link className="pill" href="/admin/">العودة إلى لوحة الإدارة</Link></header>
    <section className="page-head portal-hero"><span className="eyebrow">مركز إدارة المناهج</span><h1>دليل المقررات الجامعية</h1><p>إضافة المقررات وربطها بالجامعة والكلية والفرقة والمصدر الرسمي، مع التحكم في إظهارها.</p></section>
    {!isAdmin?<section className="panel"><p>{loading?"جارٍ التحقق من صلاحية المدير...":message}</p><Link className="btn btn-light" href="/admin/">الانتقال إلى بوابة الإدارة</Link></section>:<>
      {message&&<section className="notice">{message}</section>}
      <section className="panel">
        <h2>إضافة مقرر جديد</h2>
        <div className="form-grid">
          <div><label>الجامعة</label><select className="field" value={universityId} onChange={e=>{setUniversityId(e.target.value);setFacultyId("");}}><option value="">اختر الجامعة</option>{universities.map(item=><option key={item.id} value={item.id}>{item.university}</option>)}</select></div>
          <div><label>الكلية / الفرع</label><select className="field" value={facultyId} onChange={e=>setFacultyId(e.target.value)}><option value="">كلية غير محددة</option>{visibleFaculties.map(item=><option key={item.id} value={item.id}>{item.faculty_name} {item.branch}</option>)}</select></div>
          <div><label>الفرقة</label><select className="field" value={academicYear} onChange={e=>setAcademicYear(e.target.value)}>{[1,2,3,4,5,6,7,8].map(value=><option key={value} value={value}>الفرقة {value===1?"الأولى":value===2?"الثانية":value===3?"الثالثة":value===4?"الرابعة":value}</option>)}</select></div>
          <div><label>الفصل الدراسي</label><select className="field" value={semester} onChange={e=>setSemester(e.target.value)}><option value="">غير محدد</option><option value="1">الأول</option><option value="2">الثاني</option><option value="3">صيفي</option></select></div>
          <div><label>اسم المقرر</label><input className="field" value={courseName} onChange={e=>setCourseName(e.target.value)} placeholder="مثال: التشريح الوظيفي"/></div>
          <div><label>طبيعة المقرر</label><select className="field" value={courseType} onChange={e=>setCourseType(e.target.value)}><option value="theoretical">نظري</option><option value="practical">عملي</option><option value="mixed">نظري وعملي</option></select></div>
          <div><label>رابط المصدر الرسمي</label><input className="field" type="url" value={sourceUrl} onChange={e=>setSourceUrl(e.target.value)} placeholder="https://..."/></div>
          <div><label>حالة التوثيق</label><select className="field" value={sourceStatus} onChange={e=>setSourceStatus(e.target.value)}><option value="needs_review">يحتاج مراجعة</option><option value="official_catalog">موجود في فهرس رسمي</option><option value="official_material">مادة تعليمية رسمية</option><option value="faculty_confirmed">مؤكد من الكلية</option></select></div>
        </div>
        <button className="btn" disabled={saving||loading} onClick={()=>void addCourse()}>{saving?"جارٍ الحفظ...":"إضافة المقرر"}</button>
      </section>
      <section className="panel">
        <div className="row-between"><h2>المقررات المسجلة ({courses.length})</h2><button className="btn btn-light" onClick={()=>void load()} disabled={loading}>تحديث القائمة</button></div>
        {loading?<p className="muted">جارٍ تحميل المقررات...</p>:courses.length?courses.map(course=><article className="result-row" key={course.id}>
          <div><strong>{course.course_name}</strong><p className="tiny">{course.universities_directory?.university||"جامعة غير محددة"} · {course.institution_faculties?.faculty_name||"كلية غير محددة"} · الفرقة {course.academic_year} {course.semester?"· الفصل "+course.semester:""}</p><p className="tiny">التوثيق: {course.source_status} · {course.course_type==="practical"?"عملي":course.course_type==="mixed"?"نظري وعملي":"نظري"}</p>{course.source_url&&<a className="student-inline-link" href={course.source_url} target="_blank" rel="noreferrer">المصدر الرسمي ←</a>}</div>
          <button className="btn btn-light" onClick={()=>void toggleCourse(course)}>{course.active?"إيقاف الظهور":"إعادة التفعيل"}</button>
        </article>):<p className="muted">لم تتم إضافة مقررات بعد.</p>}
      </section>
    </>}
    <footer className="footer">FLOQ · إدارة المقررات</footer>
  </main>;
}

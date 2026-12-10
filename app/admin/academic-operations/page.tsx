"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { adminSupabase, teacherSupabase } from "../../../lib/supabase";
import { usePathname } from "next/navigation";

type Course = { id:string; title:string; grade:number; subject:string; is_published:boolean };
type Lesson = { id:string; course_id:string; title:string; is_published:boolean };
type ClassRow = { id:string; name:string; grade:number; teacher_id:string };
type Student = { id:string; full_name:string; grade:number|null };
type Enrollment = { id:string; course_id:string; student_id:string; status:string; enrolled_at:string; course?:{title:string}; student?:{full_name:string} };
type Attachment = { id:string; lesson_id:string; title:string; attachment_type:string; url:string; created_at:string; lesson?:{title:string} };
type Attendance = { id:string; class_id:string; student_id:string; attendance_date:string; status:string; notes:string; student?:{full_name:string}; class?:{name:string} };
type ClassMember = { class_id:string; student_id:string; student?:{full_name:string} };

export default function AcademicOperationsPage(){
 const pathname=usePathname();
 const supabase=pathname.startsWith("/teacher/")?teacherSupabase:adminSupabase;
 const [user,setUser]=useState<User|null>(null);
 const [role,setRole]=useState("");
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [courses,setCourses]=useState<Course[]>([]);
 const [lessons,setLessons]=useState<Lesson[]>([]);
 const [classes,setClasses]=useState<ClassRow[]>([]);
 const [students,setStudents]=useState<Student[]>([]);
 const [enrollments,setEnrollments]=useState<Enrollment[]>([]);
 const [attachments,setAttachments]=useState<Attachment[]>([]);
 const [attendance,setAttendance]=useState<Attendance[]>([]);
 const [members,setMembers]=useState<ClassMember[]>([]);
 const [courseId,setCourseId]=useState("");
 const [lessonId,setLessonId]=useState("");
 const [studentId,setStudentId]=useState("");
 const [classId,setClassId]=useState("");
 const [attendanceDate,setAttendanceDate]=useState(new Date().toISOString().slice(0,10));
 const [attendanceStatus,setAttendanceStatus]=useState("present");
 const [notes,setNotes]=useState("");
 const [attachmentTitle,setAttachmentTitle]=useState("");
 const [attachmentUrl,setAttachmentUrl]=useState("");
 const [attachmentType,setAttachmentType]=useState("link");
 const [enrollCourseId,setEnrollCourseId]=useState("");
 const [enrollStudentId,setEnrollStudentId]=useState("");

 const load=useCallback(async()=>{
  setLoading(true);setMessage("");
  const {data:{user:current}}=await supabase.auth.getUser();
  setUser(current);
  if(!current){setLoading(false);return;}
  const {data:profile}=await supabase.from("profiles").select("role").eq("id",current.id).maybeSingle();
  setRole(profile?.role??"");
  if(!["admin","teacher"].includes(profile?.role??"")){setLoading(false);return;}
  const [c,l,cl,st,en,at,att,mem]=await Promise.all([
   supabase.from("rw_courses").select("id,title,grade,subject,is_published").order("title"),
   supabase.from("rw_lessons").select("id,course_id,title,is_published").order("position"),
   supabase.from("teacher_classes").select("id,name,grade,teacher_id").eq("is_active",true).order("name"),
   supabase.from("profiles").select("id,full_name,grade").eq("role","student").order("full_name").limit(500),
   supabase.from("course_enrollments").select("id,course_id,student_id,status,enrolled_at,course:rw_courses(title),student:profiles(full_name)").order("enrolled_at",{ascending:false}).limit(200),
   supabase.from("lesson_attachments").select("id,lesson_id,title,attachment_type,url,created_at,lesson:rw_lessons(title)").order("created_at",{ascending:false}).limit(200),
   supabase.from("class_attendance").select("id,class_id,student_id,attendance_date,status,notes,student:profiles(full_name),class:teacher_classes(name)").order("attendance_date",{ascending:false}).limit(200),
   supabase.from("teacher_class_members").select("class_id,student_id,student:profiles(full_name)")
  ]);
  const failed=[c.error,l.error,cl.error,st.error,en.error,at.error,att.error,mem.error].filter(Boolean);
  if(failed.length)setMessage("تم تحميل البيانات المتاحة، وتعذر تحميل بعض الأقسام بسبب صلاحيات أو إعدادات الجدول. راجع رسائل الخطأ في قاعدة البيانات.");
  setCourses((c.data??[]) as Course[]);setLessons((l.data??[]) as Lesson[]);setClasses((cl.data??[]) as ClassRow[]);
  setStudents((st.data??[]) as Student[]);setEnrollments((en.data??[]) as unknown as Enrollment[]);
  setAttachments((at.data??[]) as unknown as Attachment[]);setAttendance((att.data??[]) as unknown as Attendance[]);setMembers((mem.data??[]) as unknown as ClassMember[]);
  setLoading(false);
 },[]);

 useEffect(()=>{void load();},[load]);

 async function addAttendance(){
  if(!classId||!studentId){setMessage("اختر الفصل والطالب أولًا.");return;}\n  if(!members.some(m=>m.class_id===classId&&m.student_id===studentId)){setMessage("هذا الطالب غير منضم إلى الفصل المحدد.");return;}
  setBusy(true);setMessage("");
  const {error}=await supabase.from("class_attendance").upsert({class_id:classId,student_id:studentId,attendance_date:attendanceDate,status:attendanceStatus,notes,recorded_by:user?.id},{onConflict:"class_id,student_id,attendance_date"});
  setBusy(false);if(error){setMessage("تعذر حفظ الحضور: "+error.message);return;}
  setNotes("");await load();setMessage("تم حفظ سجل الحضور.");
 }
 async function deleteAttendance(id:string){
  if(!window.confirm("هل تريد حذف سجل الحضور هذا؟"))return;
  const {error}=await supabase.from("class_attendance").delete().eq("id",id);
  if(error){setMessage("تعذر حذف السجل: "+error.message);return;}await load();
 }
 async function addAttachment(){
  if(!lessonId||!attachmentTitle.trim()||!attachmentUrl.trim()){setMessage("اختر الدرس واكتب اسم المرفق والرابط.");return;}
  setBusy(true);setMessage("");
  const {error}=await supabase.from("lesson_attachments").insert({lesson_id:lessonId,title:attachmentTitle.trim(),attachment_type:attachmentType,url:attachmentUrl.trim(),created_by:user?.id});
  setBusy(false);if(error){setMessage("تعذر إضافة المرفق: "+error.message);return;}
  setAttachmentTitle("");setAttachmentUrl("");await load();setMessage("تمت إضافة المرفق.");
 }
 async function deleteAttachment(id:string){
  if(!window.confirm("هل تريد حذف هذا المرفق؟"))return;
  const {error}=await supabase.from("lesson_attachments").delete().eq("id",id);
  if(error){setMessage("تعذر حذف المرفق: "+error.message);return;}await load();
 }
 async function addEnrollment(){
  if(!enrollCourseId||!enrollStudentId){setMessage("اختر المقرر والطالب.");return;}
  setBusy(true);setMessage("");
  const {error}=await supabase.from("course_enrollments").upsert({course_id:enrollCourseId,student_id:enrollStudentId,status:"active"},{onConflict:"course_id,student_id"});
  setBusy(false);if(error){setMessage("تعذر تسجيل الطالب: "+error.message);return;}
  await load();setMessage("تم تسجيل الطالب في المقرر.");
 }
 async function updateEnrollment(id:string,status:string){
  const {error}=await supabase.from("course_enrollments").update({status}).eq("id",id);
  if(error){setMessage("تعذر تحديث التسجيل: "+error.message);return;}await load();
 }

 if(loading)return <main className="shell admin-workspace"><p>جارٍ تحميل مركز العمليات الأكاديمية...</p></main>;
 if(!user||!["admin","teacher"].includes(role))return <main className="shell admin-workspace"><header className="topbar"><Link className="brand" href="/">SMART TEST</Link><Link href="/admin/">العودة للإدارة</Link></header><section className="admin-workspace-hero"><h1>مركز العمليات الأكاديمية</h1><p>{user?"هذا القسم للمديرين والمعلمين المعتمدين فقط.":"سجّل الدخول أولًا للوصول إلى إدارة المقررات والحضور."}</p><Link className="btn" href={role==="teacher"?"/teacher/":"/admin/"}>العودة إلى بوابتك</Link></section></main>;

 return <main className="shell admin-workspace">
  <header className="topbar"><Link className="brand" href="/"><span className="mark">S</span>SMART TEST</Link><nav className="portal-nav"><Link href="/admin/">لوحة الإدارة</Link><Link href={role==="teacher"?"/teacher/":"/admin/"}>بوابتي</Link></nav></header>
  <section className="admin-workspace-hero"><span className="eyebrow">إدارة التعليم والمحتوى</span><h1>مركز العمليات الأكاديمية</h1><p>إدارة تسجيلات المقررات ومرفقات الدروس والحضور من مكان واحد، مع الاحتفاظ بالمحتوى القديم.</p><div className="admin-workspace-stats"><span><b>{courses.length}</b> مقرر</span><span><b>{lessons.length}</b> درس</span><span><b>{enrollments.length}</b> تسجيل</span><span><b>{attendance.length}</b> سجل حضور</span></div></section>
  {message&&<p className="notice" role="status">{message}</p>}
  <section className="admin-workspace-grid">
   {role==="admin"&&<article className="panel admin-workspace-card"><div className="admin-workspace-heading"><span>01</span><div><h2>تسجيل طالب في مقرر</h2><p>إضافة تسجيل دون المساس بالمقررات أو الدروس الموجودة.</p></div></div>
    <label>المقرر</label><select className="field" value={enrollCourseId} onChange={e=>setEnrollCourseId(e.target.value)}><option value="">اختر المقرر</option>{courses.map(c=><option key={c.id} value={c.id}>{c.title} · الصف {c.grade}</option>)}</select>
    <label>الطالب</label><select className="field" value={enrollStudentId} onChange={e=>setEnrollStudentId(e.target.value)}><option value="">اختر الطالب</option>{students.map(s=><option key={s.id} value={s.id}>{s.full_name}</option>)}</select>
    <button className="btn full" disabled={busy} onClick={()=>void addEnrollment()}>حفظ التسجيل</button>
    <div className="admin-workspace-list">{enrollments.slice(0,8).map(e=><div className="admin-workspace-row" key={e.id}><span><b>{e.student?.full_name??"طالب"}</b><small>{e.course?.title??"مقرر"} · {e.status}</small></span><select className="field compact" value={e.status} onChange={x=>void updateEnrollment(e.id,x.target.value)}><option value="active">نشط</option><option value="paused">متوقف مؤقتًا</option><option value="completed">مكتمل</option><option value="withdrawn">منسحب</option></select></div>)}</div>
   </article>
   <article className="panel admin-workspace-card"><div className="admin-workspace-heading"><span>02</span><div><h2>مرفقات الدروس</h2><p>روابط فيديو وملفات ومستندات ومصادر مرتبطة بالدرس.</p></div></div>
    <label>الدرس</label><select className="field" value={lessonId} onChange={e=>setLessonId(e.target.value)}><option value="">اختر الدرس</option>{lessons.map(l=><option key={l.id} value={l.id}>{l.title}</option>)}</select>
    <label>اسم المرفق</label><input className="field" value={attachmentTitle} onChange={e=>setAttachmentTitle(e.target.value)} placeholder="مثال: شرح الدرس أو ورقة العمل"/>
    <label>نوع المرفق</label><select className="field" value={attachmentType} onChange={e=>setAttachmentType(e.target.value)}><option value="link">رابط</option><option value="video">فيديو</option><option value="document">مستند</option><option value="file">ملف</option><option value="audio">صوت</option></select>
    <label>الرابط</label><input className="field" type="url" value={attachmentUrl} onChange={e=>setAttachmentUrl(e.target.value)} placeholder="https://..."/>
    <button className="btn full" disabled={busy} onClick={()=>void addAttachment()}>إضافة المرفق</button>
    <div className="admin-workspace-list">{attachments.slice(0,8).map(a=><div className="admin-workspace-row" key={a.id}><span><b>{a.title}</b><small>{a.lesson?.title??"درس"} · {a.attachment_type}</small></span><button className="btn btn-light" onClick={()=>void deleteAttachment(a.id)}>حذف</button></div>)}</div>
   </article>
   <article className="panel admin-workspace-card admin-workspace-wide"><div className="admin-workspace-heading"><span>03</span><div><h2>تسجيل الحضور والغياب</h2><p>سجّل الحضور أو الغياب أو التأخير أو العذر للطلاب الموجودين في الفصل.</p></div></div>
    <div className="admin-workspace-form-grid"><div><label>الفصل</label><select className="field" value={classId} onChange={e=>setClassId(e.target.value)}><option value="">اختر الفصل</option>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div><div><label>الطالب</label><select className="field" value={studentId} onChange={e=>setStudentId(e.target.value)}><option value="">اختر طالبًا من الفصل</option>{members.filter(m=>m.class_id===classId).map(m=><option key={m.student_id} value={m.student_id}>{m.student?.full_name??m.student_id}</option>)}</select></div><div><label>التاريخ</label><input className="field" type="date" value={attendanceDate} onChange={e=>setAttendanceDate(e.target.value)}/></div><div><label>الحالة</label><select className="field" value={attendanceStatus} onChange={e=>setAttendanceStatus(e.target.value)}><option value="present">حاضر</option><option value="absent">غائب</option><option value="late">متأخر</option><option value="excused">بعذر</option></select></div></div>
    <label>ملاحظات (اختياري)</label><input className="field" value={notes} onChange={e=>setNotes(e.target.value)} placeholder="ملاحظات عن الحضور"/>
    <button className="btn" disabled={busy} onClick={()=>void addAttendance()}>حفظ الحضور</button>
    <div className="admin-workspace-list">{attendance.slice(0,30).map(a=><div className="admin-workspace-row" key={a.id}><span><b>{a.student?.full_name??"طالب"}</b><small>{a.class?.name??"فصل"} · {a.attendance_date} · {a.status}{a.notes?" · "+a.notes:""}</small></span><button className="btn btn-light" onClick={()=>void deleteAttendance(a.id)}>حذف</button></div>)}</div>
   </article>
  </section>
  <footer className="footer">SMART TEST · مركز العمليات الأكاديمية</footer>
 </main>;
}

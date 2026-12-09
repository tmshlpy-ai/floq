"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { teacherSupabase as supabase } from "../../../lib/supabase";

type Grade = { id: string; name: string };
type Subject = { id: string; name: string };
type ClassRow = { id: string; name: string; join_code: string | null; grade_id: string; subject_id: string | null };
type Member = { class_id: string; student_id: string; joined_at: string; profiles: { display_name: string } | null };

export default function TeacherClasses() {
  const [user, setUser] = useState<User | null>(null);
  const [universityId, setUniversityId] = useState<string | null>(null);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [name, setName] = useState("");
  const [grade, setGrade] = useState("");
  const [subject, setSubject] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editGrade, setEditGrade] = useState("");
  const [editSubject, setEditSubject] = useState("");
  const [message, setMessage] = useState("جارٍ تحميل الفصول...");
  const [busy, setBusy] = useState(false);

  async function load(id: string) {
    const [{ data: profile }, { data: gradeRows }, { data: subjectRows }, { data: classRows, error }] = await Promise.all([
      supabase.from("profiles").select("role,university_id").eq("id", id).single(),
      supabase.from("grades").select("id,name").order("sort_order"),
      supabase.from("subjects").select("id,name").order("sort_order"),
      supabase.from("classes").select("id,name,join_code,grade_id,subject_id").eq("teacher_id", id).order("created_at", { ascending: false }),
    ]);
    if (profile?.role !== "teacher" && profile?.role !== "admin") {
      setMessage("هذه الصفحة متاحة للمعلم المعتمد فقط. إذا أنشأت حساب معلم جديدًا، أرسل طلب الاعتماد من بوابة المعلم.");
      return;
    }
    setUniversityId(profile?.university_id ?? null);
    setGrades(gradeRows ?? []);
    setSubjects(subjectRows ?? []);
    if (error) {
      setMessage("تعذر تحميل الفصول: " + error.message);
      return;
    }
    setClasses(classRows ?? []);
    const ids = (classRows ?? []).map((item) => item.id);
    if (ids.length) {
      const { data: memberRows, error: memberError } = await supabase
        .from("class_members")
        .select("class_id,student_id,joined_at,profiles:profiles!class_members_student_id_fkey(display_name)")
        .in("class_id", ids);
      if (memberError) setMessage("تم تحميل الفصول، لكن تعذر تحميل قائمة الطلاب: " + memberError.message);
      setMembers((memberRows ?? []) as unknown as Member[]);
    } else {
      setMembers([]);
    }
    setMessage("");
  }

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      setUser(data.user ?? null);
      if (data.user) void load(data.user.id);
      else setMessage("سجّل الدخول من بوابة المعلم.");
    });
    return () => { active = false; };
  }, []);

  async function create() {
    if (!user || !name.trim() || !grade) return;
    setBusy(true);
    setMessage("");
    const bytes = new Uint8Array(5);
    crypto.getRandomValues(bytes);
    const code = Array.from(bytes).map((value) => value.toString(16).padStart(2, "0")).join("").toUpperCase();
    const { error } = await supabase.from("classes").insert({
      teacher_id: user.id,
      name: name.trim(),
      grade_id: grade,
      subject_id: subject || null,
      join_code: code,
      university_id: universityId,
    });
    setBusy(false);
    if (error) {
      setMessage("تعذر إنشاء الفصل: " + error.message);
      return;
    }
    setName("");
    setMessage("تم إنشاء الفصل. شارك كود الانضمام مع الطلاب.");
    await load(user.id);
  }

  function beginEdit(item: ClassRow) {
    setEditingId(item.id);
    setEditName(item.name);
    setEditGrade(item.grade_id);
    setEditSubject(item.subject_id ?? "");
    setMessage("");
  }

  async function saveEdit() {
    if (!user || !editingId || !editName.trim() || !editGrade) return;
    const currentClass = classes.find((item) => item.id === editingId);
    const currentMembers = members.filter((item) => item.class_id === editingId).length;
    const { count: linkedExams, error: examCountError } = await supabase.from("exams").select("id", { count: "exact", head: true }).eq("class_id", editingId);
    if (examCountError) { setMessage("تعذر التحقق من الاختبارات المرتبطة بالفصل: " + examCountError.message); return; }
    if (currentClass && currentClass.grade_id !== editGrade && (currentMembers > 0 || (linkedExams ?? 0) > 0)) {
      setMessage("لا يمكن تغيير صف الفصل بعد ارتباطه بطلاب أو اختبارات حتى لا تتأثر السجلات. أنشئ فصلًا جديدًا بالصف الصحيح.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("classes")
      .update({ name: editName.trim(), grade_id: editGrade, subject_id: editSubject || null })
      .eq("id", editingId)
      .eq("teacher_id", user.id);
    setBusy(false);
    if (error) {
      setMessage("تعذر تعديل الفصل: " + error.message);
      return;
    }
    setEditingId(null);
    setMessage("تم تحديث الفصل بنجاح.");
    await load(user.id);
  }

  async function removeClass(item: ClassRow) {
    if (!user) return;
    const count = members.filter((member) => member.class_id === item.id).length;
    const { count: linkedExams, error: examCountError } = await supabase.from("exams").select("id", { count: "exact", head: true }).eq("class_id", item.id);
    if (examCountError) { setMessage("تعذر التحقق من الاختبارات المرتبطة بالفصل: " + examCountError.message); return; }
    if (count > 0 || (linkedExams ?? 0) > 0) {
      setMessage("لا يمكن حذف فصل مرتبط بطلاب أو اختبارات حتى لا تضيع سجلاتهم.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("classes").delete().eq("id", item.id).eq("teacher_id", user.id);
    setBusy(false);
    if (error) {
      setMessage("تعذر حذف الفصل: " + error.message);
      return;
    }
    setMessage("تم حذف الفصل الفارغ.");
    await load(user.id);
  }

  async function copyCode(code: string | null) {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setMessage("تم نسخ كود الفصل.");
    } catch {
      setMessage("تعذر النسخ التلقائي. انسخ الكود يدويًا من بطاقة الفصل.");
    }
  }

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand" href="/teacher/">FLOQ · المعلم</Link>
        <Link className="pill" href="/teacher/">العودة للبوابة</Link>
      </header>
      <section className="page-head">
        <span className="eyebrow">إدارة الفصول</span>
        <h1>فصولي وطلابي</h1>
        <p className="muted">أنشئ فصلًا، وشارك كود الانضمام، وعدّل الصف أو المادة إذا احتجت.</p>
      </section>
      <section className="panel">
        <h2>إنشاء فصل جديد</h2>
        <label>اسم الفصل<input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} /></label>
        <label>الصف<select value={grade} onChange={(event) => setGrade(event.target.value)}><option value="">اختر الصف</option>{grades.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>المادة (اختياري)<select value={subject} onChange={(event) => setSubject(event.target.value)}><option value="">كل المواد</option>{subjects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <button className="btn" disabled={busy || !name.trim() || !grade} onClick={() => void create()}>{busy ? "جارٍ الحفظ…" : "إنشاء الفصل"}</button>
      </section>
      <section className="panel">
        <h2>الفصول ({classes.length})</h2>
        {classes.map((item) => {
          const classMembers = members.filter((member) => member.class_id === item.id);
          const isEditing = editingId === item.id;
          return (
            <article className="report-item" key={item.id}>
              {isEditing ? (
                <div className="form-grid">
                  <label>اسم الفصل<input value={editName} onChange={(event) => setEditName(event.target.value)} maxLength={100} /></label>
                  <label>الصف<select value={editGrade} disabled={busy || classMembers.length > 0} onChange={(event) => setEditGrade(event.target.value)}>{grades.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
                  <label>المادة<select value={editSubject} onChange={(event) => setEditSubject(event.target.value)}><option value="">كل المواد</option>{subjects.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
                  <div className="actions">
                    <button className="btn" disabled={busy || !editName.trim() || !editGrade} onClick={() => void saveEdit()}>حفظ التعديلات</button>
                    <button className="btn btn-light" disabled={busy} onClick={() => setEditingId(null)}>إلغاء</button>
                  </div>
                </div>
              ) : (
                <>
                  <h3>{item.name}</h3>
                  <p>{grades.find((row) => row.id === item.grade_id)?.name ?? "صف غير محدد"} · {subjects.find((row) => row.id === item.subject_id)?.name ?? "كل المواد"}</p>
                  <p><strong>كود الانضمام: {item.join_code ?? "غير متاح"}</strong></p>
                  <div className="actions">
                    <button className="btn btn-light" disabled={busy} onClick={() => void copyCode(item.join_code)}>نسخ الكود</button>
                    <button className="btn btn-light" disabled={busy} onClick={() => beginEdit(item)}>تعديل الفصل</button>
                    {classMembers.length === 0 && <button className="btn btn-light" disabled={busy} onClick={() => void removeClass(item)}>حذف الفصل الفارغ</button>}
                  </div>
                  <h4>الطلاب ({classMembers.length})</h4>
                  {classMembers.map((member) => <p key={member.student_id}>{member.profiles?.display_name || "طالب"} · {new Date(member.joined_at).toLocaleDateString("ar-EG")}</p>)}
                  {!classMembers.length && <p className="muted">لم ينضم طلاب بعد.</p>}
                </>
              )}
            </article>
          );
        })}
        {!classes.length && <p className="muted">لم تنشئ فصولًا بعد.</p>}
      </section>
      {message && <p role="status" aria-live="polite">{message}</p>}
      <footer className="footer">FLOQ · إدارة الفصول</footer>
    </main>
  );
}

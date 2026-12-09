"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../../../lib/supabase";

type StudentClass = { id: string; name: string; grade_id: string | null; join_code: string | null };

export default function StudentClasses() {
  const [code, setCode] = useState("");
  const [classes, setClasses] = useState<StudentClass[]>([]);
  const [gradeName, setGradeName] = useState("جارٍ التحميل...");
  const [message, setMessage] = useState("جارٍ تحميل فصولك...");
  const [busy, setBusy] = useState(false);

  async function load() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setMessage("سجّل الدخول من بوابة الطالب.");
      setGradeName("غير متاح");
      return;
    }
    const [profileResult, classResult] = await Promise.all([
      supabase.from("profiles").select("grade_id").eq("id", user.id).single(),
      supabase.from("class_members").select("classes(id,name,grade_id,join_code)").order("joined_at", { ascending: false }),
    ]);
    if (profileResult.error) {
      setMessage("تعذر قراءة الصف الدراسي من حسابك.");
      return;
    }
    if (profileResult.data?.grade_id) {
      const { data: grade } = await supabase.from("grades").select("name").eq("id", profileResult.data.grade_id).maybeSingle();
      setGradeName(grade?.name || "غير محدد");
    } else {
      setGradeName("غير محدد");
    }
    if (classResult.error) {
      setMessage("تعذر تحميل الفصول: " + classResult.error.message);
      return;
    }
    setClasses(((classResult.data ?? []).map((item) => item.classes).filter(Boolean)) as unknown as StudentClass[]);
    setMessage("");
  }

  useEffect(() => { void load(); }, []);

  async function join() {
    if (!code.trim()) {
      setMessage("اكتب كود الفصل أولًا.");
      return;
    }
    setBusy(true);
    setMessage("");
    const { error } = await supabase.rpc("join_class_by_code", { p_join_code: code.trim() });
    setBusy(false);
    if (error) {
      const detail = error.message || "";
      if (detail.includes("صف مختلف") || detail.includes("مخصص لصف")) {
        setMessage(detail);
      } else if (detail.includes("Student access required")) {
        setMessage("هذه العملية متاحة لحساب الطالب فقط. افتح بوابة الطالب.");
      } else if (detail.includes("كود الفصل غير صحيح")) {
        setMessage("كود الفصل غير صحيح أو انتهت صلاحيته. اطلب من المعلم كودًا جديدًا.");
      } else if (detail.includes("أكمل بيانات الصف")) {
        setMessage("أكمل الصف الدراسي في ملفك أولًا، ثم حاول الانضمام.");
      } else {
        setMessage("تعذر الانضمام: " + detail);
      }
      return;
    }
    setCode("");
    setMessage("تم تسجيل انضمامك إلى الفصل بنجاح.");
    await load();
  }

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand" href="/student/">FLOQ · الطالب</Link>
        <Link className="pill" href="/student/">العودة للبوابة</Link>
      </header>
      <section className="page-head">
        <span className="eyebrow">فصولي</span>
        <h1>الفصول الدراسية</h1>
        <p className="muted">انضم إلى فصل معلمك باستخدام كود الانضمام.</p>
      </section>
      <section className="panel">
        <p className="muted">الصف المسجل في حسابك: <strong>{gradeName}</strong></p>
        <label htmlFor="class-join-code">كود الفصل</label>
        <input id="class-join-code" className="field" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} maxLength={20} autoComplete="off" />
        <button className="btn" disabled={busy || code.trim().length < 6} onClick={() => void join()}>{busy ? "جارٍ الانضمام…" : "انضم للفصل"}</button>
        {message && <p role="status" aria-live="polite">{message}</p>}
      </section>
      <section className="panel">
        <h2>الفصول المنضم إليها</h2>
        {classes.map((item) => <article className="report-item" key={item.id}><strong>{item.name}</strong></article>)}
        {!classes.length && <p className="muted">لم تنضم إلى أي فصل بعد.</p>}
      </section>
      <footer className="footer">FLOQ · فصول الطالب</footer>
    </main>
  );
}

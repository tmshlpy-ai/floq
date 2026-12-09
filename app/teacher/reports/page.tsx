"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { teacherSupabase as supabase } from "../../../lib/supabase";
import { toCsv, percentage, filterAttemptsByPeriod } from "../../../lib/learning";

type Attempt = {
  score: number | null;
  max_score: number | null;
  status: string;
  submitted_at: string | null;
  student_id: string;
  student: { display_name: string } | null;
};
type Exam = {
  id: string;
  title: string;
  grade_id: string | null;
  class_id: string | null;
  grades: { name: string } | null;
  classes: { name: string } | null;
  attempts: Attempt[];
};
type Period = "all" | "30" | "90";
type GroupSummary = { id: string; name: string; total: number; graded: number; average: number | null };

function summarizeGroups(rows: Exam[], field: "grade" | "class"): GroupSummary[] {
  const groups = new Map<string, { name: string; total: number; sum: number; graded: number }>();
  for (const exam of rows) {
    const id = field === "grade" ? exam.grade_id : exam.class_id;
    if (!id) continue;
    const name = field === "grade" ? exam.grades?.name : exam.classes?.name;
    const current = groups.get(id) ?? { name: name || "غير محدد", total: 0, sum: 0, graded: 0 };
    current.total += exam.attempts.length;
    for (const attempt of exam.attempts) {
      const score = percentage(attempt.score, attempt.max_score);
      if (attempt.status === "graded" && score !== null) {
        current.sum += score;
        current.graded += 1;
      }
    }
    groups.set(id, current);
  }
  return [...groups.entries()]
    .map(([id, value]) => ({ id, name: value.name, total: value.total, graded: value.graded, average: value.graded ? value.sum / value.graded : null }))
    .sort((a, b) => (b.average ?? -1) - (a.average ?? -1));
}

export default function TeacherReports() {
  const [user, setUser] = useState<User | null>(null);
  const [rows, setRows] = useState<Exam[]>([]);
  const [period, setPeriod] = useState<Period>("all");
  const [gradeFilter, setGradeFilter] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [msg, setMsg] = useState("جارٍ تجهيز التقرير...");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      setUser(data.user ?? null);
      if (data.user) void load(data.user.id);
      else setMsg("سجّل الدخول من بوابة المعلم.");
    });
    return () => { active = false; };
  }, []);

  async function load(id: string) {
    setBusy(true);
    const { data, error } = await supabase.from("exams")
      .select("id,title,grade_id,class_id,grades!exams_grade_id_fkey(name),classes!exams_class_id_fkey(name),attempts(score,max_score,status,submitted_at,student_id,student:profiles!attempts_student_id_fkey(display_name))")
      .eq("teacher_id", id).order("created_at", { ascending: false });
    if (error) {
      setMsg("تعذر تحميل التقرير: " + error.message);
      setBusy(false);
      return;
    }
    setRows((data ?? []) as unknown as Exam[]);
    setMsg("");
    setBusy(false);
  }

  const gradeOptions = useMemo(() => {
    const values = new Map<string, string>();
    rows.forEach(exam => { if (exam.grade_id) values.set(exam.grade_id, exam.grades?.name || "صف غير محدد"); });
    return [...values.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, "ar"));
  }, [rows]);

  const classOptions = useMemo(() => {
    const values = new Map<string, string>();
    rows.forEach(exam => { if (exam.class_id) values.set(exam.class_id, exam.classes?.name || "فصل غير محدد"); });
    return [...values.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, "ar"));
  }, [rows]);

  const filtered = useMemo(() => rows
    .filter(exam => (!gradeFilter || exam.grade_id === gradeFilter) && (!classFilter || exam.class_id === classFilter))
    .map(exam => ({ ...exam, attempts: filterAttemptsByPeriod(exam.attempts, period) }))
    .filter(exam => exam.attempts.length > 0), [rows, period, gradeFilter, classFilter]);

  const allAttempts = filtered.flatMap(exam => exam.attempts);
  const graded = allAttempts.filter(attempt => attempt.status === "graded" && percentage(attempt.score, attempt.max_score) !== null);
  const average = graded.length ? graded.reduce((sum, attempt) => sum + (percentage(attempt.score, attempt.max_score) ?? 0), 0) / graded.length : null;
  const passed = graded.filter(attempt => (percentage(attempt.score, attempt.max_score) ?? 0) >= 60).length;
  const students = new Set(allAttempts.map(attempt => attempt.student_id)).size;
  const examComparison = filtered.map(exam => {
    const scored = exam.attempts.filter(attempt => attempt.status === "graded" && percentage(attempt.score, attempt.max_score) !== null);
    const mean = scored.length ? scored.reduce((sum, attempt) => sum + (percentage(attempt.score, attempt.max_score) ?? 0), 0) / scored.length : null;
    return { id: exam.id, title: exam.title, total: exam.attempts.length, graded: scored.length, average: mean };
  }).sort((a, b) => (b.average ?? -1) - (a.average ?? -1));
  const gradeComparison = useMemo(() => summarizeGroups(filtered, "grade"), [filtered]);
  const classComparison = useMemo(() => summarizeGroups(filtered, "class"), [filtered]);

  const exportCsv = () => {
    const data = [["الاختبار", "الصف", "الفصل", "اسم الطالب", "معرف الطالب", "الحالة", "الدرجة", "من", "النسبة المئوية", "تاريخ التسليم"]];
    filtered.forEach(exam => exam.attempts.forEach(attempt => data.push([
      exam.title, exam.grades?.name ?? "", exam.classes?.name ?? "", attempt.student?.display_name ?? "",
      attempt.student_id, attempt.status, String(attempt.score ?? ""), String(attempt.max_score ?? ""),
      String(percentage(attempt.score, attempt.max_score) ?? ""), attempt.submitted_at ?? ""
    ])));
    const blob = new Blob([toCsv(data)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "floq-comparison-report.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return <main className="shell">
    <header className="topbar"><Link className="brand" href="/teacher/">FLOQ · المعلم</Link><Link className="pill" href="/teacher/">العودة للبوابة</Link></header>
    <section className="page-head"><span className="eyebrow">التقارير والتحليلات</span><h1>تقارير مقارنة نتائج الطلاب</h1><p className="muted">قارن الأداء حسب الفترة والصف والفصل والاختبار، وصدّر النتائج أو اطبع التقرير بصيغة PDF.</p></section>
    {msg && <section className="notice" role="status">{msg}</section>}
    {user && <>
      <section className="panel">
        <h2>تصفية التقرير</h2>
        <div className="report-filters">
          <label>الفترة الزمنية
            <select className="field" aria-label="الفترة الزمنية للتقرير" value={period} onChange={event => setPeriod(event.target.value as Period)}>
              <option value="all">كل الفترات</option><option value="30">آخر 30 يومًا</option><option value="90">آخر 90 يومًا</option>
            </select>
          </label>
          <label>الصف الدراسي
            <select className="field" aria-label="الصف الدراسي للتقرير" value={gradeFilter} onChange={event => { setGradeFilter(event.target.value); setClassFilter(""); }}>
              <option value="">كل الصفوف</option>{gradeOptions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>الفصل
            <select className="field" aria-label="الفصل الدراسي للتقرير" value={classFilter} onChange={event => setClassFilter(event.target.value)}>
              <option value="">كل الفصول</option>{classOptions.filter(item => !gradeFilter || rows.some(exam => exam.class_id === item.id && exam.grade_id === gradeFilter)).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
        </div>
        <div className="stats report-summary">
          <div><strong>{allAttempts.length}</strong><span>المحاولات المسلّمة</span></div>
          <div><strong>{graded.length}</strong><span>النتائج المصححة</span></div>
          <div><strong>{students}</strong><span>الطلاب</span></div>
          <div><strong>{average === null ? "—" : average.toFixed(1) + "%"}</strong><span>متوسط الأداء</span></div>
        </div>
        <p className="muted">اجتازوا 60% فأكثر: {passed} من {graded.length} نتيجة مصححة.</p>
        <div className="row-between"><button className="btn btn-light" onClick={exportCsv} disabled={!allAttempts.length || busy}>تصدير CSV للنتائج المعروضة</button><button className="btn" onClick={() => window.print()} disabled={!allAttempts.length || busy}>طباعة / حفظ PDF</button></div>
      </section>

      <section className="panel">
        <h2>مقارنة متوسط الأداء حسب الاختبار</h2>
        {examComparison.length ? examComparison.map(exam => <article className="report-item" key={exam.id}>
          <div className="report-meta"><strong>{exam.title}</strong><strong>{exam.average === null ? "—" : exam.average.toFixed(1) + "%"}</strong></div>
          <div className="report-track"><div className="report-fill" style={{ width: Math.min(100, Math.max(0, exam.average ?? 0)) + "%" }} /></div>
          <p className="tiny">{exam.total} محاولة مسلّمة · {exam.graded} نتيجة مصححة</p>
        </article>) : <p className="muted">لا توجد نتائج مسلّمة في الفترة والفلاتر المختارة.</p>}
      </section>

      <section className="panel">
        <h2>مقارنة الأداء حسب الصف</h2>
        {gradeComparison.length ? gradeComparison.map(group => <article className="report-item" key={group.id}>
          <div className="report-meta"><strong>{group.name}</strong><strong>{group.average === null ? "—" : group.average.toFixed(1) + "%"}</strong></div>
          <div className="report-track"><div className="report-fill" style={{ width: Math.min(100, Math.max(0, group.average ?? 0)) + "%" }} /></div>
          <p className="tiny">{group.total} محاولة · {group.graded} نتيجة مصححة</p>
        </article>) : <p className="muted">لا توجد نتائج مرتبطة بصف دراسي ضمن الاختيار الحالي.</p>}
      </section>

      <section className="panel">
        <h2>مقارنة الأداء حسب الفصل</h2>
        {classComparison.length ? classComparison.map(group => <article className="report-item" key={group.id}>
          <div className="report-meta"><strong>{group.name}</strong><strong>{group.average === null ? "—" : group.average.toFixed(1) + "%"}</strong></div>
          <div className="report-track"><div className="report-fill" style={{ width: Math.min(100, Math.max(0, group.average ?? 0)) + "%" }} /></div>
          <p className="tiny">{group.total} محاولة · {group.graded} نتيجة مصححة</p>
        </article>) : <p className="muted">لا توجد نتائج مرتبطة بفصول ضمن الاختيار الحالي.</p>}
      </section>

      <section className="panel">
        <h2>تفاصيل النتائج ({allAttempts.length})</h2>
        {filtered.map(exam => <section key={exam.id}><h3>{exam.title}</h3><p className="tiny">{exam.grades?.name ?? "صف غير محدد"} · {exam.classes?.name ?? "غير مرتبط بفصل"}</p>{exam.attempts.map((attempt, index) => <article className="result-row" key={exam.id + "-" + attempt.student_id + "-" + index}>
          <div><strong>{attempt.student?.display_name ?? "طالب"}</strong><p className="tiny">{attempt.status === "graded" ? "تم التصحيح" : attempt.status} · {attempt.submitted_at ? new Date(attempt.submitted_at).toLocaleString("ar-EG") : "—"}</p></div>
          <strong>{percentage(attempt.score, attempt.max_score) === null ? "—" : percentage(attempt.score, attempt.max_score) + "%"}</strong>
        </article>)}</section>)}
        {!filtered.length && <p className="muted">لا توجد بيانات ضمن الفترة المختارة.</p>}
      </section>
    </>}
    <style>{`@media print { .topbar,.footer,button,.pill,select { display:none !important; } body { background:#fff !important; } .shell { max-width:100% !important; padding:0 !important; } .panel { box-shadow:none !important; border:1px solid #bbb !important; break-inside:avoid; } }`}</style>
    <footer className="footer">FLOQ · تقارير المعلم</footer>
  </main>;
}

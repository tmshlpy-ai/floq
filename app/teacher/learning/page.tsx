"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { teacherSupabase as supabase } from "../../../lib/supabase";

type Grade = { id: string; name: string };
type Subject = { id: string; name: string };
type Resource = { id: string; title: string; resource_type: string; is_published: boolean; approval_status: string; created_at: string; grades: { name: string } | null; subjects: { name: string } | null };
type Assignment = { id: string; title: string; due_at: string | null; max_points: number; is_published: boolean; approval_status: string; created_at: string; grades: { name: string } | null; subjects: { name: string } | null };
type Submission = { id: string; assignment_id: string; student_id: string; answer_text: string | null; submitted_at: string; score: number | null; feedback: string | null; grading_status: string; profiles: { display_name: string } | null; assignments: { title: string; max_points: number } | null };
type Challenge = { id: string; title: string; metric: "points" | "graded_exams"; goal_value: number; starts_at: string; ends_at: string; is_published: boolean; grades: { name: string } | null };

export default function TeacherLearningManager() {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [universityId, setUniversityId] = useState<string | null>(null);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [challengeTitle, setChallengeTitle] = useState("");
  const [challengeDescription, setChallengeDescription] = useState("");
  const [challengeMetric, setChallengeMetric] = useState<"points" | "graded_exams">("points");
  const [challengeGoal, setChallengeGoal] = useState("100");
  const [challengeGrade, setChallengeGrade] = useState("");
  const [challengeStarts, setChallengeStarts] = useState(() => new Date().toISOString().slice(0,16));
  const [challengeEnds, setChallengeEnds] = useState(() => new Date(Date.now()+7*86400000).toISOString().slice(0,16));
  const [resourceTitle, setResourceTitle] = useState("");
  const [resourceDescription, setResourceDescription] = useState("");
  const [resourceType, setResourceType] = useState<"video" | "pdf" | "link" | "article">("video");
  const [resourceUrl, setResourceUrl] = useState("");
  const [resourceBody, setResourceBody] = useState("");
  const [resourceGrade, setResourceGrade] = useState("");
  const [resourceSubject, setResourceSubject] = useState("");
  const [assignmentTitle, setAssignmentTitle] = useState("");
  const [assignmentInstructions, setAssignmentInstructions] = useState("");
  const [assignmentDue, setAssignmentDue] = useState("");
  const [assignmentPoints, setAssignmentPoints] = useState("10");
  const [assignmentGrade, setAssignmentGrade] = useState("");
  const [assignmentSubject, setAssignmentSubject] = useState("");
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, string>>({});
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("جارٍ التحقق من حساب المعلم...");

  const load = useCallback(async (current: User) => {
    setBusy(true);
    const [profileResult, gradeResult, subjectResult, resourceResult, assignmentResult, submissionResult, challengeResult] = await Promise.all([
      supabase.from("profiles").select("role,university_id").eq("id", current.id).single(),
      supabase.from("grades").select("id,name").order("sort_order"),
      supabase.from("subjects").select("id,name").order("sort_order"),
      supabase.from("learning_resources").select("id,title,resource_type,is_published,approval_status,created_at,grades(name),subjects(name)").eq("teacher_id", current.id).order("created_at", { ascending: false }),
      supabase.from("assignments").select("id,title,due_at,max_points,is_published,approval_status,created_at,grades(name),subjects(name)").eq("teacher_id", current.id).order("created_at", { ascending: false }),
      supabase.from("assignment_submissions").select("id,assignment_id,student_id,answer_text,submitted_at,score,feedback,grading_status,profiles!assignment_submissions_student_id_fkey(display_name),assignments!inner(title,max_points,teacher_id)").eq("assignments.teacher_id", current.id).order("submitted_at", { ascending: false }),
      supabase.from("learning_challenges").select("id,title,metric,goal_value,starts_at,ends_at,is_published,grades(name)").eq("teacher_id", current.id).order("created_at", { ascending: false })
    ]);
    setBusy(false);
    const currentRole = profileResult.data?.role ?? null;
    setRole(currentRole);
    setUniversityId(profileResult.data?.university_id ?? null);
    if (profileResult.error || (currentRole !== "teacher" && currentRole !== "admin")) {
      setMessage("هذه الأدوات متاحة لحساب المعلم المعتمد أو مدير المنصة فقط.");
      return;
    }
    setGrades(gradeResult.data ?? []);
    setSubjects(subjectResult.data ?? []);
    setResources((resourceResult.data ?? []) as unknown as Resource[]);
    setAssignments((assignmentResult.data ?? []) as unknown as Assignment[]);
    setSubmissions((submissionResult.data ?? []) as unknown as Submission[]);
    setChallenges((challengeResult.data ?? []) as unknown as Challenge[]);
    const errors = [gradeResult.error, subjectResult.error, resourceResult.error, assignmentResult.error, submissionResult.error, challengeResult.error].filter(Boolean);
    setMessage(errors.length ? "تم تحميل الصفحة مع تعذر تحميل بعض السجلات. حدّث الصفحة للمحاولة مرة أخرى." : "");
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const current = data.session?.user ?? null;
      setUser(current);
      if (current) void load(current);
      else setMessage("سجّل الدخول من بوابة المعلم أولًا.");
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const current = session?.user ?? null;
      setUser(current);
      if (current) void load(current);
      else { setRole(null); setResources([]); setAssignments([]); setSubmissions([]); setMessage("سجّل الدخول من بوابة المعلم أولًا."); }
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, [load]);

  async function publishResource() {
    if (!user) return;
    if (resourceTitle.trim().length < 2) { setMessage("اكتب عنوانًا واضحًا للدرس."); return; }
    if (resourceType === "article" ? !resourceBody.trim() : !/^https:\/\//i.test(resourceUrl.trim())) {
      setMessage(resourceType === "article" ? "اكتب محتوى الدرس." : "أدخل رابطًا يبدأ بـ https://.");
      return;
    }
    setBusy(true); setMessage("");
    const { error } = await supabase.from("learning_resources").insert({
      teacher_id: user.id, grade_id: resourceGrade || null, subject_id: resourceSubject || null,
      title: resourceTitle.trim(), description: resourceDescription.trim() || null, resource_type: resourceType,
      content_url: resourceType === "article" ? null : resourceUrl.trim(), body: resourceType === "article" ? resourceBody.trim() : null,
      is_published: true, published_at: new Date().toISOString(), university_id: universityId
    });
    setBusy(false);
    if (error) { setMessage("تعذر نشر الدرس: " + error.message); return; }
    setResourceTitle(""); setResourceDescription(""); setResourceUrl(""); setResourceBody("");
    setMessage("تم إرسال الدرس إلى مراجعة المدير. سيظهر للطلاب بعد الاعتماد.");
    await load(user);
  }

  async function publishAssignment() {
    if (!user) return;
    const points = Number(assignmentPoints);
    if (assignmentTitle.trim().length < 2 || !assignmentInstructions.trim()) { setMessage("أدخل عنوان الواجب وتعليماته."); return; }
    if (!Number.isFinite(points) || points <= 0 || points > 10000) { setMessage("أدخل درجة كلية صحيحة أكبر من صفر."); return; }
    const dueAt = assignmentDue ? new Date(assignmentDue).toISOString() : null;
    if (dueAt && new Date(dueAt).getTime() <= Date.now()) { setMessage("موعد التسليم يجب أن يكون في المستقبل."); return; }
    setBusy(true); setMessage("");
    const { error } = await supabase.from("assignments").insert({
      teacher_id: user.id, grade_id: assignmentGrade || null, subject_id: assignmentSubject || null,
      title: assignmentTitle.trim(), instructions: assignmentInstructions.trim(), due_at: dueAt,
      max_points: points, is_published: true, published_at: new Date().toISOString(), university_id: universityId
    });
    setBusy(false);
    if (error) { setMessage("تعذر نشر الواجب: " + error.message); return; }
    setAssignmentTitle(""); setAssignmentInstructions(""); setAssignmentDue(""); setAssignmentPoints("10");
    setMessage("تم إرسال الواجب إلى مراجعة المدير. سيظهر للطلاب بعد الاعتماد.");
    await load(user);
  }

  async function gradeSubmission(item: Submission) {
    const score = Number(gradeDrafts[item.id]);
    const max = Number(item.assignments?.max_points ?? 0);
    if (!Number.isFinite(score) || score < 0 || score > max) { setMessage("الدرجة يجب أن تكون من صفر إلى " + max + "."); return; }
    setBusyId(item.id); setMessage("");
    const { error } = await supabase.from("assignment_submissions").update({
      score, feedback: feedbackDrafts[item.id]?.trim() || null, grading_status: "graded"
    }).eq("id", item.id);
    setBusyId(null);
    if (error) { setMessage("تعذر حفظ التصحيح: " + error.message); return; }
    setSubmissions((old) => old.map((row) => row.id === item.id ? { ...row, score, feedback: feedbackDrafts[item.id]?.trim() || null, grading_status: "graded" } : row));
    setMessage("تم حفظ درجة الواجب وملاحظات المعلم.");
  }

  async function publishChallenge() {
    if (!user) return;
    const goal = Number(challengeGoal);
    const startsAt = new Date(challengeStarts);
    const endsAt = new Date(challengeEnds);
    if (challengeTitle.trim().length < 3 || !challengeDescription.trim()) { setMessage("أدخل عنوان التحدي ووصفه."); return; }
    if (!Number.isInteger(goal) || goal < 1 || goal > 100000) { setMessage("أدخل هدفًا صحيحًا للتحدي."); return; }
    if (!Number.isFinite(startsAt.getTime()) || !Number.isFinite(endsAt.getTime()) || endsAt <= startsAt) { setMessage("تأكد من صحة تاريخ بداية التحدي ونهايته."); return; }
    setBusy(true); setMessage("");
    const { error } = await supabase.from("learning_challenges").insert({
      teacher_id: user.id, grade_id: challengeGrade || null, title: challengeTitle.trim(),
      description: challengeDescription.trim(), metric: challengeMetric, goal_value: goal,
      starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString(), is_published: true, university_id: universityId
    });
    setBusy(false);
    if (error) { setMessage("تعذر نشر التحدي: " + error.message); return; }
    setChallengeTitle(""); setChallengeDescription("");
    setMessage("تم نشر التحدي. يمكن للطلاب المطابقين الانضمام ومتابعة تقدمهم.");
    await load(user);
  }

  return <main className="shell">
    <a className="skip-link" href="#teacher-learning-content">تخطي إلى إدارة المحتوى</a>
    <header className="topbar"><Link className="brand" href="/teacher/">FLOQ · المعلم</Link><Link className="pill" href="/teacher/">العودة للوحة المعلم</Link></header>
    <section className="page-head"><span className="eyebrow">إدارة المحتوى التعليمي</span><h1>الدروس والواجبات</h1><p className="muted">انشر المحتوى لصفوفك، واستقبل إجابات الطلاب وصححها من مكان واحد.</p></section>
    {message && <section className="notice" role="status" aria-live="polite">{message}</section>}
    {!user ? <section className="panel"><div className="learning-empty"><strong>تسجيل الدخول مطلوب</strong><Link className="btn" href="/teacher/">بوابة المعلم</Link></div></section> : role !== "teacher" && role !== "admin" ? <section className="panel"><h2>حساب المعلم غير معتمد</h2><p className="muted">يجب اعتماد دور المعلم من إدارة فلوك قبل نشر المحتوى.</p></section> : <div id="teacher-learning-content" tabIndex={-1}>
      <section className="teacher-learning-grid">
        <div className="teacher-learning-card">
          <h2>نشر درس أو مورد</h2>
          <label htmlFor="resource-title">عنوان الدرس</label><input id="resource-title" className="field" value={resourceTitle} onChange={e => setResourceTitle(e.target.value)} placeholder="مثال: مقدمة الوحدة الأولى" />
          <label htmlFor="resource-description">وصف مختصر</label><textarea id="resource-description" className="field" rows={2} value={resourceDescription} onChange={e => setResourceDescription(e.target.value)} />
          <label htmlFor="resource-type">نوع المحتوى</label><select id="resource-type" className="field" value={resourceType} onChange={e => setResourceType(e.target.value as typeof resourceType)}><option value="video">فيديو</option><option value="pdf">ملف PDF</option><option value="link">رابط تعليمي</option><option value="article">درس مكتوب</option></select>
          {resourceType === "article" ? <><label htmlFor="resource-body">محتوى الدرس</label><textarea id="resource-body" className="field" rows={7} value={resourceBody} onChange={e => setResourceBody(e.target.value)} /></> : <><label htmlFor="resource-url">رابط المحتوى الآمن HTTPS</label><input id="resource-url" className="field" type="url" value={resourceUrl} onChange={e => setResourceUrl(e.target.value)} placeholder="https://..." /></>}
          <div className="form-grid"><div><label htmlFor="resource-grade">الصف المستهدف</label><select id="resource-grade" className="field" value={resourceGrade} onChange={e => setResourceGrade(e.target.value)}><option value="">كل الصفوف</option>{grades.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></div><div><label htmlFor="resource-subject">المادة</label><select id="resource-subject" className="field" value={resourceSubject} onChange={e => setResourceSubject(e.target.value)}><option value="">غير محدد</option>{subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div></div>
          <button className="btn full" disabled={busy} onClick={() => void publishResource()}>{busy ? "جارٍ النشر..." : "نشر الدرس"}</button>
        </div>
        <div className="teacher-learning-card">
          <h2>إنشاء واجب</h2>
          <label htmlFor="assignment-title">عنوان الواجب</label><input id="assignment-title" className="field" value={assignmentTitle} onChange={e => setAssignmentTitle(e.target.value)} placeholder="مثال: حل تدريبات الدرس" />
          <label htmlFor="assignment-instructions">التعليمات</label><textarea id="assignment-instructions" className="field" rows={5} value={assignmentInstructions} onChange={e => setAssignmentInstructions(e.target.value)} />
          <div className="form-grid"><div><label htmlFor="assignment-grade">الصف المستهدف</label><select id="assignment-grade" className="field" value={assignmentGrade} onChange={e => setAssignmentGrade(e.target.value)}><option value="">كل الصفوف</option>{grades.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></div><div><label htmlFor="assignment-subject">المادة</label><select id="assignment-subject" className="field" value={assignmentSubject} onChange={e => setAssignmentSubject(e.target.value)}><option value="">غير محدد</option>{subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div></div>
          <div className="form-grid"><div><label htmlFor="assignment-points">الدرجة الكلية</label><input id="assignment-points" className="field" type="number" min="1" max="10000" value={assignmentPoints} onChange={e => setAssignmentPoints(e.target.value)} /></div><div><label htmlFor="assignment-due">آخر موعد (اختياري)</label><input id="assignment-due" className="field" type="datetime-local" value={assignmentDue} onChange={e => setAssignmentDue(e.target.value)} /></div></div>
          <button className="btn full" disabled={busy} onClick={() => void publishAssignment()}>{busy ? "جارٍ النشر..." : "نشر الواجب"}</button>
        </div>
      </section>
      <section className="teacher-learning-card">
        <h2>إنشاء تحدٍ للطلاب</h2>
        <p className="muted">حدد هدفًا زمنيًا بالنقاط أو بعدد الاختبارات المصححة. تقدم الطلاب يُحدّث تلقائيًا.</p>
        <label htmlFor="challenge-title">عنوان التحدي</label><input id="challenge-title" className="field" value={challengeTitle} onChange={e=>setChallengeTitle(e.target.value)} placeholder="مثال: تحدي 100 نقطة" />
        <label htmlFor="challenge-description">وصف التحدي</label><textarea id="challenge-description" className="field" rows={3} value={challengeDescription} onChange={e=>setChallengeDescription(e.target.value)} />
        <div className="form-grid"><div><label htmlFor="challenge-metric">نوع الهدف</label><select id="challenge-metric" className="field" value={challengeMetric} onChange={e=>setChallengeMetric(e.target.value as typeof challengeMetric)}><option value="points">جمع النقاط</option><option value="graded_exams">عدد الاختبارات المصححة</option></select></div><div><label htmlFor="challenge-goal">قيمة الهدف</label><input id="challenge-goal" className="field" type="number" min="1" max="100000" value={challengeGoal} onChange={e=>setChallengeGoal(e.target.value)} /></div><div><label htmlFor="challenge-grade">الصف المستهدف</label><select id="challenge-grade" className="field" value={challengeGrade} onChange={e=>setChallengeGrade(e.target.value)}><option value="">كل الصفوف</option>{grades.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></div></div>
        <div className="form-grid"><div><label htmlFor="challenge-starts">بداية التحدي</label><input id="challenge-starts" className="field" type="datetime-local" value={challengeStarts} onChange={e=>setChallengeStarts(e.target.value)} /></div><div><label htmlFor="challenge-ends">نهاية التحدي</label><input id="challenge-ends" className="field" type="datetime-local" value={challengeEnds} onChange={e=>setChallengeEnds(e.target.value)} /></div></div>
        <button className="btn" disabled={busy} onClick={()=>void publishChallenge()}>{busy ? "جارٍ النشر..." : "نشر التحدي"}</button>
      </section>
      <section className="panel"><h2>تحدياتك المنشورة</h2>{challenges.length ? challenges.map(c=><article className="result-row" key={c.id}><div><strong>{c.title}</strong><p className="tiny">{c.grades?.name ?? "كل الصفوف"} · {c.metric==="points" ? "هدف بالنقاط" : "هدف بعدد الاختبارات"} · {c.goal_value} · {new Date(c.starts_at).toLocaleDateString("ar-EG")} – {new Date(c.ends_at).toLocaleDateString("ar-EG")}</p></div><span className="learning-badge">{c.is_published ? "منشور" : "مسودة"}</span></article>) : <p className="muted">لم تنشئ تحديات بعد.</p>}</section>
      <section className="panel"><h2>المحتوى وحالة الاعتماد</h2>{resources.length ? resources.map(r => <article className="result-row" key={r.id}><div><strong>{r.title}</strong><p className="tiny">{r.resource_type} · {r.grades?.name ?? "كل الصفوف"} · {r.subjects?.name ?? "مادة غير محددة"}</p></div><span className="learning-badge">{r.is_published ? "منشور ومعتمد" : r.approval_status === "pending" ? "بانتظار اعتماد المدير" : r.approval_status === "rejected" ? "مرفوض" : "مسودة"}</span></article>) : <p className="muted">لم تنشر دروسًا بعد.</p>}</section>
      <section className="panel"><h2>الواجبات المنشورة</h2>{assignments.length ? assignments.map(a => <article className="result-row" key={a.id}><div><strong>{a.title}</strong><p className="tiny">{a.grades?.name ?? "كل الصفوف"} · {a.subjects?.name ?? "مادة غير محددة"} · {a.due_at ? new Date(a.due_at).toLocaleString("ar-EG") : "بلا موعد"}</p></div><div><strong>{a.max_points} درجة</strong><span className="learning-badge">{a.is_published ? "منشور ومعتمد" : a.approval_status === "pending" ? "بانتظار اعتماد المدير" : a.approval_status === "rejected" ? "مرفوض" : "مسودة"}</span></div></article>) : <p className="muted">لم تنشر واجبات بعد.</p>}</section>
      <section className="panel"><h2>تسليمات الطلاب والتصحيح</h2>{submissions.length ? submissions.map(item => <article className="teacher-submission" key={item.id}>
        <div className="teacher-submission-head"><strong>{item.profiles?.display_name || "طالب"}</strong><span className="learning-badge">{item.assignments?.title ?? "واجب"}</span><span className="tiny">{new Date(item.submitted_at).toLocaleString("ar-EG")}</span></div>
        <p>{item.answer_text || "لم يكتب الطالب إجابة نصية."}</p>
        {item.grading_status === "graded" ? <div className="notice">الدرجة: {item.score} / {item.assignments?.max_points}{item.feedback ? <p>{item.feedback}</p> : null}</div> : <div className="form-grid"><div><label htmlFor={"grade-" + item.id}>الدرجة</label><input id={"grade-" + item.id} className="field" type="number" min="0" max={item.assignments?.max_points ?? 0} value={gradeDrafts[item.id] ?? ""} onChange={e => setGradeDrafts(old => ({ ...old, [item.id]: e.target.value }))} /></div><div><label htmlFor={"feedback-" + item.id}>ملاحظات المعلم</label><textarea id={"feedback-" + item.id} className="field" rows={2} value={feedbackDrafts[item.id] ?? ""} onChange={e => setFeedbackDrafts(old => ({ ...old, [item.id]: e.target.value }))} /></div><div><button className="btn" disabled={busyId === item.id} onClick={() => void gradeSubmission(item)}>{busyId === item.id ? "جارٍ الحفظ..." : "حفظ التصحيح"}</button></div></div>}
      </article>) : <p className="muted">لا توجد تسليمات حتى الآن.</p>}</section>
    </div>}
    <footer className="footer">FLOQ · بوابة المعلم التعليمية</footer>
  </main>;
}

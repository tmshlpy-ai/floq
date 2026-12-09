"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../../../lib/supabase";

type Resource = {
  id: string; title: string; description: string | null; resource_type: "video" | "pdf" | "link" | "article";
  content_url: string | null; body: string | null; published_at: string | null;
  subjects: { name: string } | null;
};
type Assignment = {
  id: string; title: string; instructions: string; due_at: string | null; max_points: number;
  subjects: { name: string } | null;
};
type Submission = {
  id: string; assignment_id: string; answer_text: string | null; submitted_at: string;
  score: number | null; feedback: string | null; grading_status: "submitted" | "graded" | "returned";
};
type ResourceProgress = { resource_id: string; is_favorite: boolean; viewed_at: string | null; completed_at: string | null };
type Notice = {
  id: string; title: string; body: string; kind: string; href: string | null; read_at: string | null; created_at: string;
};

const kindLabels: Record<string, string> = { video: "فيديو", pdf: "ملف PDF", link: "رابط تعليمي", article: "درس مكتوب" };
const noticeLabels: Record<string, string> = { general: "عام", lesson: "درس", assignment: "واجب", exam: "اختبار", result: "نتيجة", certificate: "شهادة" };

export default function StudentLearningCenter() {
  const [user, setUser] = useState<User | null>(null);
  const [resources, setResources] = useState<Resource[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [resourceProgress, setResourceProgress] = useState<Record<string, ResourceProgress>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<"all" | "lessons" | "favorites" | "assignments" | "notifications">("all");
  const [message, setMessage] = useState("جارٍ تحميل مركز التعلم...");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async (current: User) => {
    setMessage("");
    const [resourceResult, assignmentResult, submissionResult, noticeResult, profileResult, progressResult] = await Promise.all([
      supabase.from("learning_resources").select("id,title,description,resource_type,content_url,body,published_at,subjects(name)").eq("is_published", true).order("published_at", { ascending: false }).limit(100),
      supabase.from("assignments").select("id,title,instructions,due_at,max_points,subjects(name)").eq("is_published", true).order("due_at", { ascending: true }).limit(100),
      supabase.from("assignment_submissions").select("id,assignment_id,answer_text,submitted_at,score,feedback,grading_status").eq("student_id", current.id).limit(200),
      supabase.from("notifications").select("id,title,body,kind,href,read_at,created_at").eq("recipient_id", current.id).order("created_at", { ascending: false }).limit(50),
      supabase.from("profiles").select("role").eq("id", current.id).single(),
      supabase.from("student_resource_progress").select("resource_id,is_favorite,viewed_at,completed_at").eq("student_id", current.id)
    ]);
    if (profileResult.error || profileResult.data?.role !== "student") {
      setMessage("هذه الصفحة مخصصة لحسابات الطلاب فقط. سجّل الدخول بحساب طالب.");
      return;
    }
    const errors = [resourceResult.error, assignmentResult.error, submissionResult.error, noticeResult.error, progressResult.error].filter(Boolean);
    if (errors.length) setMessage("تم تحميل ما أمكن، لكن تعذر تحميل بعض الأقسام. حدّث الصفحة أو حاول لاحقًا.");
    setResources((resourceResult.data ?? []) as unknown as Resource[]);
    setAssignments((assignmentResult.data ?? []) as unknown as Assignment[]);
    setSubmissions((submissionResult.data ?? []) as Submission[]);
    setNotices((noticeResult.data ?? []) as Notice[]);
    setResourceProgress(Object.fromEntries(((progressResult.data ?? []) as ResourceProgress[]).map((item) => [item.resource_id, item])));
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      if (!data.user) { setUser(null); setMessage("سجّل الدخول من بوابة الطالب لعرض الدروس والواجبات والتنبيهات."); return; }
      setUser(data.user);
      void load(data.user);
    });
    return () => { active = false; };
  }, [load]);

  const submissionByAssignment = useMemo(() => new Map(submissions.map((item) => [item.assignment_id, item])), [submissions]);
  const unreadCount = notices.filter((notice) => !notice.read_at).length;
  const visibleResources = tab === "all" || tab === "lessons" || tab === "favorites";
  const filteredResources = tab === "favorites" ? resources.filter(resource => resourceProgress[resource.id]?.is_favorite) : resources;
  const visibleAssignments = tab === "all" || tab === "assignments";
  const visibleNotices = tab === "all" || tab === "notifications";

  async function recordResourceActivity(resourceId: string, eventType: string) {
    if (!user) return;
    const { error } = await supabase.from("student_activity_events").insert({ student_id: user.id, resource_id: resourceId, event_type: eventType });
    if (error) setMessage("تعذر حفظ سجل النشاط على الخادم. حاول مرة أخرى.");
  }

  async function markResourceViewed(resource: Resource) {
    if (!user) return;
    const now = new Date().toISOString();
    const current = resourceProgress[resource.id];
    const { error } = await supabase.from("student_resource_progress").upsert({
      student_id: user.id, resource_id: resource.id, is_favorite: current?.is_favorite ?? false, viewed_at: now
    }, { onConflict: "student_id,resource_id" });
    if (error) { setMessage("تعذر حفظ تقدم مشاهدة الدرس."); return; }
    setResourceProgress(old => ({ ...old, [resource.id]: { resource_id: resource.id, is_favorite: current?.is_favorite ?? false, viewed_at: now, completed_at: current?.completed_at ?? null } }));
    await recordResourceActivity(resource.id, "resource_opened");
  }

  async function toggleFavorite(resource: Resource) {
    if (!user) return;
    const current = resourceProgress[resource.id];
    const favorite = !current?.is_favorite;
    const { error } = await supabase.from("student_resource_progress").upsert({
      student_id: user.id, resource_id: resource.id, is_favorite: favorite, viewed_at: current?.viewed_at ?? null, completed_at: current?.completed_at ?? null
    }, { onConflict: "student_id,resource_id" });
    if (error) { setMessage("تعذر حفظ المفضلة على حسابك."); return; }
    setResourceProgress(old => ({ ...old, [resource.id]: { resource_id: resource.id, is_favorite: favorite, viewed_at: current?.viewed_at ?? null, completed_at: current?.completed_at ?? null } }));
    await recordResourceActivity(resource.id, favorite ? "resource_favorited" : "resource_unfavorited");
  }

  async function toggleResourceCompleted(resource: Resource) {
    if (!user) return;
    const current = resourceProgress[resource.id];
    const completedAt = current?.completed_at ? null : new Date().toISOString();
    const { error } = await supabase.from("student_resource_progress").upsert({
      student_id: user.id, resource_id: resource.id, is_favorite: current?.is_favorite ?? false, viewed_at: current?.viewed_at ?? null, completed_at: completedAt
    }, { onConflict: "student_id,resource_id" });
    if (error) { setMessage("تعذر حفظ حالة الدرس."); return; }
    setResourceProgress(old => ({ ...old, [resource.id]: { resource_id: resource.id, is_favorite: current?.is_favorite ?? false, viewed_at: current?.viewed_at ?? null, completed_at: completedAt } }));
    await recordResourceActivity(resource.id, completedAt ? "resource_completed" : "resource_opened");
  }

  async function submitAssignment(assignment: Assignment) {
    if (!user) return;
    const answer = (drafts[assignment.id] ?? submissionByAssignment.get(assignment.id)?.answer_text ?? "").trim();
    if (!answer) { setMessage("اكتب إجابتك قبل تسليم الواجب."); return; }
    if (assignment.due_at && new Date(assignment.due_at).getTime() < Date.now()) { setMessage("انتهى موعد تسليم هذا الواجب."); return; }
    setBusyId(assignment.id); setMessage("");
    const { data, error } = await supabase.from("assignment_submissions").upsert({
      assignment_id: assignment.id, student_id: user.id, answer_text: answer, submitted_at: new Date().toISOString()
    }, { onConflict: "assignment_id,student_id" }).select("id,assignment_id,answer_text,submitted_at,score,feedback,grading_status").single();
    setBusyId(null);
    if (error) { setMessage("تعذر تسليم الواجب: " + error.message); return; }
    await supabase.from("student_activity_events").insert({ student_id: user.id, event_type: "assignment_submitted", metadata: { assignment_id: assignment.id } });
    setSubmissions((old) => [...old.filter((item) => item.assignment_id !== assignment.id), data as Submission]);
    setMessage("تم تسليم الواجب وحفظه في حسابك.");
  }

  async function markRead(notice: Notice) {
    if (!user || notice.read_at) return;
    const readAt = new Date().toISOString();
    const { error } = await supabase.from("notifications").update({ read_at: readAt }).eq("id", notice.id).eq("recipient_id", user.id);
    if (error) { setMessage("تعذر تحديث الإشعار: " + error.message); return; }
    setNotices((old) => old.map((item) => item.id === notice.id ? { ...item, read_at: readAt } : item));
  }

  return (
    <main className="shell">
      <a className="skip-link" href="#learning-content">تخطي إلى محتوى مركز التعلم</a>
      <header className="topbar">
        <Link className="brand" href="/student/">SMART TEST · الطالب</Link>
        <Link className="pill" href="/student/">العودة للوحة الطالب</Link>
      </header>
      <section className="page-head">
        <span className="eyebrow">مساحتك التعليمية</span>
        <h1>مركز التعلم</h1>
        <p className="muted">دروسك وملفاتك وواجباتك وتنبيهاتك في مكان واحد.</p>
      </section>
      {message && <section className="notice" role="status" aria-live="polite">{message}</section>}
      {!user ? <section className="panel"><div className="learning-empty"><strong>سجّل الدخول أولًا</strong><p>افتح بوابة الطالب ثم ارجع إلى مركز التعلم.</p><Link className="btn" href="/student/">بوابة الطالب</Link></div></section> : (
        <div id="learning-content" tabIndex={-1}>
          <div className="learning-toolbar">
            <div className="learning-tabs" role="group" aria-label="تصفية مركز التعلم">
              <button className="learning-tab" aria-pressed={tab === "all"} onClick={() => setTab("all")}>الكل</button>
              <button className="learning-tab" aria-pressed={tab === "lessons"} onClick={() => setTab("lessons")}>الدروس</button>
              <button className="learning-tab" aria-pressed={tab === "favorites"} onClick={() => setTab("favorites")}>المفضلة</button>
              <button className="learning-tab" aria-pressed={tab === "assignments"} onClick={() => setTab("assignments")}>الواجبات</button>
              <button className="learning-tab" aria-pressed={tab === "notifications"} onClick={() => setTab("notifications")}>الإشعارات ({unreadCount})</button>
            </div>
            <button className="btn btn-light" onClick={() => user && void load(user)}>تحديث المحتوى</button>
          </div>

          {visibleResources && <section className="student-section" aria-labelledby="learning-lessons-title">
            <div className="student-section-heading"><div><span className="eyebrow">تعلم في أي وقت</span><h2 id="learning-lessons-title">الدروس والمواد</h2></div><span className="student-count">{resources.length} مورد</span></div>
            {filteredResources.length ? <div className="learning-grid">{filteredResources.map((resource) => <article className="learning-card" key={resource.id}>
              <span className="learning-badge">{kindLabels[resource.resource_type]}{resource.subjects?.name ? " · " + resource.subjects.name : ""}</span>
              <h3>{resource.title}</h3>
              {resource.description && <p>{resource.description}</p>}
              {resource.resource_type === "article" && resource.body && <details><summary onClick={() => void markResourceViewed(resource)}>قراءة الدرس</summary><p>{resource.body}</p></details>}
              <div className="learning-card-actions">
                {resource.content_url && <a className="btn btn-light" href={resource.content_url} target="_blank" rel="noopener noreferrer" onClick={() => void markResourceViewed(resource)}>{resource.resource_type === "video" ? "مشاهدة الدرس" : resource.resource_type === "pdf" ? "فتح الملف" : "فتح المورد"}</a>}
                <button className="btn btn-light" aria-pressed={!!resourceProgress[resource.id]?.is_favorite} onClick={() => void toggleFavorite(resource)}>{resourceProgress[resource.id]?.is_favorite ? "★ في المفضلة" : "☆ أضف للمفضلة"}</button>
                <button className="btn btn-light" aria-pressed={!!resourceProgress[resource.id]?.completed_at} onClick={() => void toggleResourceCompleted(resource)}>{resourceProgress[resource.id]?.completed_at ? "✓ تم إنجاز الدرس" : "تحديد كمكتمل"}</button>
              </div>
              <div className="learning-card-meta"><span>{resource.published_at ? new Date(resource.published_at).toLocaleDateString("ar-EG") : "محتوى منشور"}</span></div>
            </article>)}</div> : <div className="learning-empty"><strong>{tab === "favorites" ? "لا توجد دروس في المفضلة" : "لا توجد دروس منشورة حتى الآن"}</strong><span>{tab === "favorites" ? "أضف الدروس إلى المفضلة لتصل إليها بسرعة." : "ستظهر هنا الفيديوهات والملخصات والملفات التي ينشرها المعلم."}</span></div>}
          </section>}

          {visibleAssignments && <section className="student-section" aria-labelledby="learning-assignments-title">
            <div className="student-section-heading"><div><span className="eyebrow">طبّق ما تعلمته</span><h2 id="learning-assignments-title">الواجبات</h2></div><span className="student-count">{assignments.length} واجب</span></div>
            {assignments.length ? <div className="learning-grid">{assignments.map((assignment) => {
              const submission = submissionByAssignment.get(assignment.id);
              const expired = !!assignment.due_at && new Date(assignment.due_at).getTime() < Date.now();
              const graded = submission?.grading_status === "graded";
              return <article className="learning-card" key={assignment.id}>
                <span className="learning-badge">{assignment.subjects?.name ?? "واجب"}</span>
                <h3>{assignment.title}</h3><p>{assignment.instructions}</p>
                <div className="learning-card-meta"><span>الدرجة: {assignment.max_points}</span><span>{assignment.due_at ? "آخر موعد: " + new Date(assignment.due_at).toLocaleString("ar-EG") : "دون موعد محدد"}</span></div>
                {submission ? <div className="notice" role="status">{graded ? "تم التصحيح: " + (submission.score ?? "—") + " / " + assignment.max_points : submission.grading_status === "returned" ? "أعاد المعلم الواجب للمراجعة" : "تم التسليم · بانتظار مراجعة المعلم"}{submission.feedback && <p>{submission.feedback}</p>}</div> : null}
                <label htmlFor={"assignment-" + assignment.id}>إجابتك</label>
                <textarea id={"assignment-" + assignment.id} className="field learning-answer" rows={4} value={drafts[assignment.id] ?? submission?.answer_text ?? ""} disabled={graded || expired} onChange={(event) => setDrafts((old) => ({ ...old, [assignment.id]: event.target.value }))} placeholder="اكتب إجابتك هنا..." />
                <div className="learning-card-actions"><button className="btn" disabled={busyId === assignment.id || graded || expired} onClick={() => void submitAssignment(assignment)}>{busyId === assignment.id ? "جارٍ التسليم..." : submission ? "تحديث التسليم" : "تسليم الواجب"}</button>{expired && <span className="tiny">انتهى موعد التسليم</span>}</div>
              </article>;
            })}</div> : <div className="learning-empty"><strong>لا توجد واجبات مطلوبة</strong><span>عندما يضيف المعلم واجبًا لصفك سيظهر هنا مع موعد التسليم.</span></div>}
          </section>}

          {visibleNotices && <section className="student-section" aria-labelledby="learning-notifications-title">
            <div className="student-section-heading"><div><span className="eyebrow">ابقَ على اطلاع</span><h2 id="learning-notifications-title">الإشعارات</h2></div><span className="student-count">{unreadCount} غير مقروء</span></div>
            {notices.length ? <div className="learning-card">{notices.map((notice) => <article className={"learning-notice" + (!notice.read_at ? " unread" : "")} key={notice.id}>
              <div className="learning-notice-content"><span className="learning-badge">{noticeLabels[notice.kind] ?? "تنبيه"}</span><strong>{notice.title}</strong><p>{notice.body}</p><small>{new Date(notice.created_at).toLocaleString("ar-EG")}</small>{notice.href && <p><Link className="student-inline-link" href={notice.href}>فتح التفاصيل ←</Link></p>}</div>
              {!notice.read_at && <button className="learning-mark-read" onClick={() => void markRead(notice)}>تحديد كمقروء</button>}
            </article>)}</div> : <div className="learning-empty"><strong>لا توجد إشعارات بعد</strong><span>ستظهر هنا تنبيهات المعلم ونتائجك والواجبات الجديدة.</span></div>}
          </section>}
        </div>
      )}
      <footer className="footer">SMART TEST · مركز التعلم</footer>
    </main>
  );
}

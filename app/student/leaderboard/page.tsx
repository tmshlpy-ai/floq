"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../../../lib/supabase";

type Profile = { role: string; grade_id: string | null; leaderboard_opt_in: boolean };
type LeaderRow = { rank_position: number; student_name: string; total_points: number; is_self: boolean };
type Achievement = { id: string; achievement_key: string; title: string; description: string; icon: string; awarded_at: string };

export default function StudentLeaderboard() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [leaders, setLeaders] = useState<LeaderRow[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [points, setPoints] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("جارٍ تحميل لوحة الشرف...");

  const load = useCallback(async (current: User) => {
    const [p, l, pts, a] = await Promise.all([
      supabase.from("profiles").select("role,grade_id,leaderboard_opt_in").eq("id", current.id).single(),
      supabase.rpc("student_leaderboard", { p_limit: 30 }),
      supabase.from("student_points").select("points").eq("student_id", current.id),
      supabase.from("student_achievements").select("id,achievement_key,title,description,icon,awarded_at").eq("student_id", current.id).order("awarded_at", { ascending: false })
    ]);
    if (p.error || p.data?.role !== "student") { setMessage("هذه الصفحة متاحة لحسابات الطلاب فقط."); return; }
    setProfile(p.data as Profile);
    if (l.error || pts.error || a.error) { setMessage("تعذر تحميل بعض بيانات لوحة الشرف. حدّث الصفحة للمحاولة مرة أخرى."); }
    else setMessage("");
    setLeaders((l.data ?? []) as LeaderRow[]);
    setPoints((pts.data ?? []).reduce((sum, row) => sum + Number(row.points || 0), 0));
    setAchievements((a.data ?? []) as Achievement[]);
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      if (!data.user) { setMessage("سجّل الدخول من بوابة الطالب لعرض نقاطك وإنجازاتك."); return; }
      setUser(data.user);
      void load(data.user);
    });
    return () => { active = false; };
  }, [load]);

  async function changePrivacy(enabled: boolean) {
    if (!user) return;
    setBusy(true); setMessage("");
    const { data, error } = await supabase.rpc("set_leaderboard_opt_in", { p_enabled: enabled });
    setBusy(false);
    if (error) { setMessage("تعذر تحديث إعداد الخصوصية: " + error.message); return; }
    setProfile((old) => old ? { ...old, leaderboard_opt_in: Boolean(data) } : old);
    await load(user);
    setMessage(enabled ? "أصبحت مشاركًا في لوحة الشرف لطلاب صفك." : "تم إخفاء اسمك من لوحة الشرف. ستظل نقاطك وإنجازاتك خاصة بك.");
  }

  return <main className="shell">
    <a className="skip-link" href="#leaderboard-content">تخطي إلى لوحة الشرف</a>
    <header className="topbar"><Link className="brand" href="/student/">FLOQ · الطالب</Link><Link className="pill" href="/student/">العودة للبوابة</Link></header>
    <section className="page-head"><span className="eyebrow">التقدم والتحفيز</span><h1>لوحة الشرف</h1><p className="muted">اجمع النقاط مع كل اختبار مصحح، واحصل على شارات تقدير لإنجازاتك.</p></section>
    {message && <section className="notice" role="status" aria-live="polite">{message}</section>}
    {!user ? <section className="panel"><div className="learning-empty"><strong>تسجيل الدخول مطلوب</strong><Link className="btn" href="/student/">بوابة الطالب</Link></div></section> : profile && <div id="leaderboard-content" tabIndex={-1}>
      <section className="stats student-stats"><div><strong>{points}</strong><span>إجمالي نقاطك</span></div><div><strong>{achievements.length}</strong><span>الشارات المكتسبة</span></div><div><strong>{profile.leaderboard_opt_in ? "مشارك" : "خاص"}</strong><span>حالة الظهور</span></div></section>
      <section className="panel">
        <div className="row-between"><div><h2>خصوصية لوحة الشرف</h2><p className="muted">اسمك لا يظهر لأي طالب إلا إذا فعّلت المشاركة بنفسك. المشاركة مقتصرة على طلاب صفك، ولا تعرض درجاتك أو محاولاتك.</p></div><label className="switch-label"><input type="checkbox" checked={profile.leaderboard_opt_in} disabled={busy} onChange={e => void changePrivacy(e.target.checked)} /> إظهار اسمي</label></div>
        <p className="privacy-note">إعداد المشاركة مغلق افتراضيًا. يمكنك إيقافه في أي وقت، وستظل نقاطك وشاراتك محفوظة في حسابك الخاص.</p>
      </section>
      <section className="panel"><h2>ترتيب طلاب صفك المشاركين</h2>{leaders.length ? leaders.map(row => <article className={"leaderboard-row" + (row.is_self ? " is-self" : "")} key={row.rank_position + ":" + row.student_name}><span className="leaderboard-rank">{row.rank_position}</span><strong>{row.student_name}{row.is_self ? " · أنت" : ""}</strong><span className="leaderboard-points">{row.total_points} نقطة</span></article>) : <div className="learning-empty"><strong>لا يوجد مشاركون ظاهرون بعد</strong><span>تظهر الأسماء هنا فقط بعد تفعيل المشاركة الاختيارية.</span></div>}</section>
      <section className="panel"><h2>شارات إنجازاتك</h2>{achievements.length ? <div className="achievement-grid">{achievements.map(item => <article className="achievement-card" key={item.id}><span className="achievement-icon" aria-hidden="true">{item.icon}</span><strong>{item.title}</strong><p>{item.description}</p><p>{new Date(item.awarded_at).toLocaleDateString("ar-EG")}</p></article>)}</div> : <div className="learning-empty"><strong>ابدأ رحلتك نحو أول شارة</strong><span>أكمل اختبارًا مصححًا، وحقق نتائج مميزة لفتح شارات جديدة.</span></div>}</section>
    </div>}
    <footer className="footer">FLOQ · لوحة الشرف</footer>
  </main>;
}

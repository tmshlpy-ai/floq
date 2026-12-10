"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { adminSupabase as supabase } from "../../../lib/supabase";

type PublicationItem = {
  exam_id: string;
  title: string;
  status: string;
  results_published: boolean;
  allow_answer_review: boolean;
  attempt_count: number;
  submitted_count: number;
  pending_manual_count: number;
  created_at: string;
};

export default function AdminResultsPage() {
  const [user, setUser] = useState<User | null>(null);
  const [items, setItems] = useState<PublicationItem[]>([]);
  const [message, setMessage] = useState("جارٍ التحقق من صلاحية المدير...");
  const [busy, setBusy] = useState<string | null>(null);

  async function load(current: User) {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", current.id)
      .single();
    if (profileError || profile?.role !== "admin") {
      setItems([]);
      setMessage("هذه الصفحة متاحة لمدير المنصة فقط.");
      return;
    }
    const { data, error } = await supabase.rpc("admin_list_exam_publication_queue");
    if (error) {
      setMessage("تعذر تحميل قائمة النتائج: " + error.message);
      return;
    }
    setItems((data ?? []) as PublicationItem[]);
    setMessage((data ?? []).length ? "تحكم في نشر الدرجات ومراجعة الإجابات لكل اختبار." : "لا توجد اختبارات مسجلة حاليًا.");
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const current = data.session?.user ?? null;
      setUser(current);
      if (current) void load(current);
      else setMessage("سجّل الدخول بحساب المدير.");
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const current = session?.user ?? null;
      setUser(current);
      if (current) void load(current);
      else {
        setItems([]);
        setMessage("سجّل الدخول بحساب المدير.");
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  async function updatePublication(item: PublicationItem, publish: boolean, allowReview: boolean) {
    if (!user) return;
    if (publish && !item.results_published && item.pending_manual_count > 0) {
      const accepted = window.confirm(
        `توجد ${item.pending_manual_count} محاولة تنتظر التصحيح اليدوي. هل تريد نشر النتائج الآن بصلاحية المدير؟`,
      );
      if (!accepted) return;
    }
    setBusy(item.exam_id);
    setMessage("");
    const { data, error } = await supabase.rpc("set_exam_result_publication", {
      p_exam_id: item.exam_id,
      p_publish: publish,
      p_allow_answer_review: allowReview,
    });
    setBusy(null);
    if (error) {
      setMessage("تعذر تحديث إعدادات النتيجة: " + error.message);
      return;
    }
    setItems((old) => old.map((row) => row.exam_id === item.exam_id ? {
      ...row,
      results_published: data.results_published === true,
      allow_answer_review: data.allow_answer_review === true,
    } : row));
    setMessage(publish
      ? (allowReview ? "تم نشر الدرجات والسماح بمراجعة الإجابات." : "تم نشر الدرجات دون إظهار مفاتيح الإجابة.")
      : "تم إخفاء نتائج الاختبار عن الطلاب وأولياء الأمور.");
  }

  return (
    <main className="shell" dir="rtl">
      <header className="topbar">
        <Link className="brand" href="/admin/">SMART TEST · المدير</Link>
        <Link className="pill" href="/admin/">العودة للإدارة</Link>
      </header>
      <section className="page-head">
        <span className="eyebrow">النتائج والتصحيح</span>
        <h1>إدارة نشر النتائج</h1>
        <p className="muted">الدرجات لا تظهر للطالب أو ولي الأمر قبل النشر. ومراجعة الإجابات الصحيحة لها صلاحية مستقلة.</p>
      </section>
      {message && <section className="notice" role="status">{message}</section>}
      <section className="panel portal-panel">
        <div className="row-between">
          <h2>الاختبارات ({items.length})</h2>
          <button className="btn btn-light" disabled={busy !== null || !user} onClick={() => user && void load(user)}>تحديث القائمة</button>
        </div>
        {items.map((item) => (
          <article className="result-row" key={item.exam_id}>
            <div>
              <strong>{item.title}</strong>
              <p className="tiny">الحالة: {item.status === "published" ? "منشور" : item.status === "draft" ? "مسودة" : item.status}</p>
              <p className="tiny">المحاولات: {item.attempt_count} · تم التسليم: {item.submitted_count} · ينتظر التصحيح اليدوي: {item.pending_manual_count}</p>
              <p className="tiny">نشر النتائج: {item.results_published ? "نعم" : "لا"} · مراجعة الإجابات: {item.allow_answer_review ? "مسموحة" : "مغلقة"}</p>
            </div>
            <div className="admin-tools-grid">
              <button className="btn" disabled={busy !== null || item.submitted_count === 0} onClick={() => void updatePublication(item, !item.results_published, item.results_published ? false : item.allow_answer_review)}>
                {busy === item.exam_id ? "جارٍ الحفظ..." : item.results_published ? "إخفاء النتائج" : "نشر النتائج"}
              </button>
              <button className="btn btn-light" disabled={busy !== null || !item.results_published} onClick={() => void updatePublication(item, true, !item.allow_answer_review)}>
                {item.allow_answer_review ? "إيقاف مراجعة الإجابات" : "السماح بمراجعة الإجابات"}
              </button>
            </div>
          </article>
        ))}
        {!items.length && <p className="muted">لا توجد اختبارات لعرضها.</p>}
      </section>
      <footer className="footer">SMART TEST — اختبر بذكاء · إدارة النتائج</footer>
    </main>
  );
}

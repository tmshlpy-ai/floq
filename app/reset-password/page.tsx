"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let alive = true;
    const checkSession = async () => {
      const { data, error } = await supabase.auth.getSession();
      if (!alive) return;
      if (error || !data.session) {
        setMessage("رابط الاستعادة غير صالح أو انتهت صلاحيته. ارجع لبوابة الدخول واطلب رابطًا جديدًا.");
      } else {
        setReady(true);
      }
    };
    void checkSession();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!alive) return;
      if (event === "PASSWORD_RECOVERY" && session) {
        setReady(true);
        setMessage("");
      }
    });
    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, []);

  async function updatePassword() {
    if (password.length < 8) {
      setMessage("كلمة المرور الجديدة يجب ألا تقل عن 8 أحرف.");
      return;
    }
    if (password !== confirmPassword) {
      setMessage("تأكيد كلمة المرور غير مطابق.");
      return;
    }
    setBusy(true);
    setMessage("");
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setMessage("تعذر تحديث كلمة المرور: " + error.message);
      return;
    }
    setSuccess(true);
    setMessage("تم تحديث كلمة المرور بنجاح. يمكنك تسجيل الدخول الآن.");
    await supabase.auth.signOut();
  }

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="mark">F</span>FLOQ</Link>
        <Link className="pill" href="/student/">بوابة الطالب</Link>
      </header>
      <section className="auth-wrap">
        <div className="auth-card">
          <span className="feature-icon">🔐</span>
          <span className="eyebrow">استعادة الحساب</span>
          <h1>تعيين كلمة مرور جديدة</h1>
          {!ready && !success ? (
            <p className="muted">جارٍ التحقق من رابط الاستعادة...</p>
          ) : success ? (
            <p className="muted">تم حفظ كلمة المرور الجديدة. استخدم كلمة المرور الجديدة عند تسجيل الدخول.</p>
          ) : (
            <>
              <label>كلمة المرور الجديدة</label>
              <input
                className="field"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="8 أحرف على الأقل"
              />
              <label>تأكيد كلمة المرور</label>
              <input
                className="field"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="أعد كتابة كلمة المرور"
              />
              <button className="btn full" disabled={busy || password.length < 8 || !confirmPassword} onClick={updatePassword}>
                {busy ? "جارٍ حفظ كلمة المرور..." : "حفظ كلمة المرور الجديدة"}
              </button>
            </>
          )}
          {message && <p className="tiny">{message}</p>}
          <Link className="text-btn" href="/student/">العودة إلى تسجيل الدخول</Link>
        </div>
      </section>
    </main>
  );
}

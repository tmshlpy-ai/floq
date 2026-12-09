"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase,teacherSupabase,adminSupabase,parentSupabase,recoverySupabase } from "../../lib/supabase";

async function isLeakedPassword(value: string): Promise<boolean> {
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(value));
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
  const response = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, {
    method: "GET",
    headers: { "Add-Padding": "true" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error("PASSWORD_CHECK_UNAVAILABLE");
  const suffix = hash.slice(5);
  const lines = (await response.text()).split(/\\r?\\n/);
  return lines.some(line => {
    const [candidate, count] = line.trim().split(":");
    return candidate?.toUpperCase() === suffix && Number(count) > 0;
  });
}

function passwordIsStrong(value: string) {
  return value.length >= 8 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /[0-9]/.test(value) && /[^A-Za-z0-9]/.test(value);
}

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [activeClient,setActiveClient]=useState(supabase);

  useEffect(() => {
    let alive = true;
    let subscription: { unsubscribe: () => void } | null = null;
    const checkSession = async () => {
      const portal = new URLSearchParams(window.location.search).get("portal");
      const target = portal === "teacher" ? teacherSupabase : portal === "admin" ? adminSupabase : portal === "parent" ? parentSupabase : supabase;
      const recoveryHash = window.location.hash.includes("type=recovery") || window.location.hash.includes("access_token=");
      if (recoveryHash) {
        const { data: source } = await recoverySupabase.auth.getSession();
        if (!source.session) {
          if (alive) setMessage("رابط الاستعادة غير صالح أو انتهت صلاحيته. اطلب رابطًا جديدًا.");
          return;
        }
        if (source.session) {
          const { error: transferError } = await target.auth.setSession({
            access_token: source.session.access_token,
            refresh_token: source.session.refresh_token,
          });
          if (transferError) {
            if (alive) setMessage("تعذر تجهيز جلسة الاستعادة للبوابة المطلوبة. اطلب رابط استعادة جديدًا.");
            return;
          }
          await recoverySupabase.auth.signOut();
        }
      }
      if (!alive) return;
      setActiveClient(target);
      const { data, error } = await target.auth.getSession();
      if (!alive) return;
      if (error || !data.session) {
        setMessage("رابط الاستعادة غير صالح أو انتهت صلاحيته. ارجع لبوابة الدخول واطلب رابطًا جديدًا.");
      } else {
        setReady(true);
      }
      const { data: authListener } = target.auth.onAuthStateChange((event, session) => {
        if (!alive) return;
        if (event === "PASSWORD_RECOVERY" && session) {
          setReady(true);
          setMessage("");
        }
      });
      subscription = authListener.subscription;
    };
    void checkSession();
    return () => {
      alive = false;
      subscription?.unsubscribe();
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
    try {
      if (await isLeakedPassword(password)) {
        setBusy(false);
        setMessage("كلمة المرور ظهرت في تسريبات سابقة. اختر كلمة مرور مختلفة.");
        return;
      }
    } catch {
      setBusy(false);
      setMessage("تعذر التحقق الآمن من كلمة المرور حاليًا. لم نرسل كلمة المرور إلى أي جهة؛ حاول مرة أخرى بعد استقرار الاتصال.");
      return;
    }
    const { error } = await activeClient.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setMessage("تعذر تحديث كلمة المرور: " + error.message);
      return;
    }
    setSuccess(true);
    setMessage("تم تحديث كلمة المرور بنجاح. يمكنك تسجيل الدخول الآن.");
    await activeClient.auth.signOut();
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
              <p className="tiny">نفحص كلمة المرور بطريقة تحافظ على الخصوصية: يُرسل أول 5 أحرف من بصمة SHA-1 فقط إلى Have I Been Pwned، ولا تُرسل كلمة المرور أو بصمتها الكاملة.</p>\n              <label>تأكيد كلمة المرور</label>
              <input
                className="field"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="أعد كتابة كلمة المرور"
              />
              <button className="btn full" disabled={busy || !passwordIsStrong(password) || !confirmPassword} onClick={updatePassword}>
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

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase,teacherSupabase,adminSupabase,parentSupabase,recoverySupabase } from "../../lib/supabase";
import { isLeakedPassword, passwordIsStrong } from "../../lib/password-security";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [activeClient,setActiveClient]=useState(supabase);
  const [returnPath,setReturnPath]=useState("/student/");

  useEffect(() => {
    let alive = true;
    let subscription: { unsubscribe: () => void } | null = null;
    const checkSession = async () => {
      const params = new URLSearchParams(window.location.search);
      let marker: { portal?: string; mode?: string } | null = null;
      try {
        const rawMarker = window.localStorage.getItem("floq-auth-flow");
        marker = rawMarker ? JSON.parse(rawMarker) as { portal?: string; mode?: string } : null;
      } catch {
        marker = null;
      }
      let portal = params.get("portal") || marker?.portal || "";
      const tokenHash = params.get("token_hash");
      const otpType = params.get("type");
      let confirmationOnly = marker?.mode === "confirm" || params.get("mode") === "confirm" || otpType === "signup" || otpType === "email";
      const destinationForPortal = (value: string) => value === "teacher" ? "/teacher/" : value === "admin" ? "/admin/" : value === "parent" ? "/parent/" : "/student/";
      setReturnPath(destinationForPortal(portal));
      const recoveryHash = params.has("code") || Boolean(tokenHash && otpType) || window.location.hash.includes("type=recovery") || window.location.hash.includes("access_token=");

      if (recoveryHash) {
        if (tokenHash && otpType) {
          const { error: otpError } = await recoverySupabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: otpType as import("@supabase/supabase-js").EmailOtpType,
          });
          if (otpError) {
            if (alive) setMessage("رابط التأكيد أو الاستعادة غير صالح أو انتهت صلاحيته. اطلب رابطًا جديدًا.");
            return;
          }
        }

        const { data: source } = await recoverySupabase.auth.getSession();
        if (!source.session) {
          if (alive) setMessage("لم نتمكن من استعادة جلسة الرابط. افتح الرابط من نفس المتصفح أو اطلب رابطًا جديدًا.");
          return;
        }

        const metadata = source.session.user.user_metadata || {};
        if (metadata.auth_flow_hint === "confirm") confirmationOnly = true;
        if (!portal) {
          const hint = metadata.portal_hint;
          if (hint === "teacher" || hint === "admin" || hint === "parent" || hint === "student") {
            portal = hint;
          } else {
            const { data: profile } = await recoverySupabase
              .from("profiles")
              .select("role")
              .eq("id", source.session.user.id)
              .maybeSingle();
            portal = profile?.role === "teacher" ? "teacher"
              : profile?.role === "admin" ? "admin"
              : profile?.role === "parent" ? "parent"
              : "student";
          }
        }

        setReturnPath(destinationForPortal(portal));
        const target = portal === "teacher" ? teacherSupabase
          : portal === "admin" ? adminSupabase
          : portal === "parent" ? parentSupabase
          : supabase;
        const { error: transferError } = await target.auth.setSession({
          access_token: source.session.access_token,
          refresh_token: source.session.refresh_token,
        });
        if (transferError) {
          if (alive) setMessage("تعذر تجهيز جلسة البوابة المطلوبة. اطلب رابطًا جديدًا.");
          return;
        }

        if (confirmationOnly) {
          await target.auth.updateUser({ data: { auth_flow_hint: null } });
          if (portal === "teacher") {
            // Creating a teacher account only submits an application; admin approval still grants the role.
            await target.rpc("submit_teacher_application", { p_note: "" });
          }
        }
        await recoverySupabase.auth.signOut({ scope: "local" });
        window.localStorage.removeItem("floq-auth-flow");
        const cleanUrl = new URL(window.location.href);
        ["code", "token_hash", "type", "portal", "mode"].forEach((key) => cleanUrl.searchParams.delete(key));
        cleanUrl.hash = "";
        window.history.replaceState({}, "", cleanUrl.pathname);

        if (confirmationOnly) {
          const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "/floq";
          const destination = portal === "teacher" ? "/teacher/"
            : portal === "admin" ? "/admin/"
            : portal === "parent" ? "/parent/"
            : "/student/";
          if (alive) {
            setMessage("تم تأكيد البريد بنجاح. جارٍ فتح بوابتك...");
            window.location.replace(`${basePath}${destination}`);
          }
          return;
        }
      }

      if (!alive) return;
      const target = portal === "teacher" ? teacherSupabase
        : portal === "admin" ? adminSupabase
        : portal === "parent" ? parentSupabase
        : supabase;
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
    await activeClient.auth.signOut({ scope: "local" });
  }

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="mark">F</span>FLOQ</Link>
        <Link className="pill" href={returnPath}>العودة إلى بوابتك</Link>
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
              <label htmlFor="reset-new-password">كلمة المرور الجديدة</label>
              <input
                id="reset-new-password"
                className="field"
                type="password"
                maxLength={72}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="من 8 إلى 72 حرفًا"
              />
              <p className="tiny">نفحص كلمة المرور بطريقة تحافظ على الخصوصية: يُرسل أول 5 أحرف من بصمة SHA-1 فقط إلى Have I Been Pwned، ولا تُرسل كلمة المرور أو بصمتها الكاملة.</p>
              <label htmlFor="reset-confirm-password">تأكيد كلمة المرور</label>
              <input
                id="reset-confirm-password"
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
          <Link className="text-btn" href={returnPath}>العودة إلى تسجيل الدخول</Link>
        </div>
      </section>
    </main>
  );
}

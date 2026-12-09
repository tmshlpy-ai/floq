"use client";

import { useEffect, useState } from "react";
import { createClient, type EmailOtpType } from "@supabase/supabase-js";

const SUPABASE_URL = "https://oeurmdrvohdnhmsemgll.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_9YjW87TMKOAQiNS46YVmhQ_rQp_uEa5";
const PORTALS = {
  student: { storageKey: "floq-student-auth-v1", fallback: "/student/" },
  teacher: { storageKey: "floq-teacher-auth-v1", fallback: "/teacher/" },
  admin: { storageKey: "floq-admin-auth-v1", fallback: "/admin/" },
  parent: { storageKey: "floq-parent-auth-v1", fallback: "/parent/" },
} as const;

export default function AuthCallbackPage() {
  const [message, setMessage] = useState("جارٍ تأكيد رابط البريد الإلكتروني بأمان...");
  useEffect(() => {
    let active = true;
    async function completeAuthentication() {
      const url = new URL(window.location.href);
      const portalName = url.searchParams.get("portal") as keyof typeof PORTALS | null;
      const portal = portalName ? PORTALS[portalName] : undefined;
      if (!portal) { if (active) setMessage("رابط التأكيد غير مكتمل. ارجع إلى المنصة واطلب رابطًا جديدًا."); return; }
      const client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: { storageKey: portal.storageKey, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      });
      try {
        const code = url.searchParams.get("code");
        const tokenHash = url.searchParams.get("token_hash");
        const otpType = url.searchParams.get("type") as EmailOtpType | null;
        let result;
        if (code) result = await client.auth.exchangeCodeForSession(code);
        else if (tokenHash && otpType) result = await client.auth.verifyOtp({ token_hash: tokenHash, type: otpType });
        else {
          const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
          const accessToken = hash.get("access_token");
          const refreshToken = hash.get("refresh_token");
          if (!accessToken || !refreshToken) throw new Error("رابط التأكيد منتهي أو غير صالح.");
          result = await client.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
        }
        if (result.error) throw result.error;
        if (!result.data.session) throw new Error("لم يتم إنشاء جلسة دخول. اطلب رابطًا جديدًا.");
        if (portalName === "teacher") {
          const { error: applicationError } = await client.rpc("submit_teacher_application", { p_note: "" });
          if (applicationError) {
            throw new Error("تم تأكيد البريد، لكن تعذر إرسال طلب اعتماد المعلم تلقائيًا. افتح بوابة المعلم واضغط إرسال طلب الانضمام. " + applicationError.message);
          }
        }
        const requestedNext = url.searchParams.get("next") || portal.fallback;
        const next = requestedNext.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : portal.fallback;
        const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "/floq";
        if (active) {
          setMessage("تم تأكيد البريد بنجاح. جارٍ فتح حسابك...");
          window.location.replace(`${basePath}${next}`);
        }
      } catch (error) {
        if (!active) return;
        const detail = error instanceof Error ? error.message : "تعذر تأكيد الرابط.";
        setMessage(`${detail} ارجع إلى صفحة الدخول واطلب رابطًا جديدًا.`);
      }
    }
    void completeAuthentication();
    return () => { active = false; };
  }, []);
  return <main className="shell auth-callback-page"><section className="panel registration-card" role="status" aria-live="polite"><span className="eyebrow">FLOQ · تأكيد آمن</span><h1>تأكيد حسابك</h1><p className="muted">{message}</p></section></main>;
}

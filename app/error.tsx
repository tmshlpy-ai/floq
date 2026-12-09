"use client";

import Link from "next/link";
import {useEffect,useRef} from "react";
import {supabase,teacherSupabase,adminSupabase,parentSupabase} from "../lib/supabase";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const logged=useRef(false);
  useEffect(()=>{if(logged.current)return;logged.current=true;void(async()=>{try{for(const client of [supabase,teacherSupabase,adminSupabase,parentSupabase]){const {data}=await client.auth.getUser();if(data.user){await client.from("platform_health_events").insert({user_id:data.user.id,event_type:"client_render_error",route:window.location.pathname.slice(0,200),safe_code:"render_boundary"});break;}}}catch{/* Telemetry must never block recovery. */}})();},[]);
  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand" href="/"><span className="mark">S</span>SMART TEST</Link>
        <span className="pill">حدث خطأ</span>
      </header>
      <section className="auth-wrap">
        <div className="auth-card" style={{ textAlign: "center" }}>
          <span className="feature-icon" style={{ margin: "0 auto" }}>⚠️</span>
          <span className="eyebrow">تعذر إكمال الطلب</span>
          <h1>حدث خطأ غير متوقع</h1>
          <p className="muted">حاول مرة أخرى. إذا استمرت المشكلة، ارجع إلى الصفحة الرئيسية.</p>
          <button className="btn full" onClick={() => reset()}>إعادة المحاولة</button>
          <Link className="text-btn" href="/">العودة إلى الرئيسية</Link>
        </div>
      </section>
      <footer className="footer">SMART TEST — اختبر بذكاء</footer>
    </main>
  );
}

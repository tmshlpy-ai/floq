"use client";
import { useEffect } from "react";

export default function AdminPage() {
  useEffect(() => {
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
    window.location.replace(`${basePath}/admin-restored.html`);
  }, []);
  return <main dir="rtl" style={{minHeight:"100vh",display:"grid",placeItems:"center",fontFamily:"Tahoma,Arial,sans-serif"}}>جارٍ فتح لوحة إدارة SMART TEST...</main>;
}

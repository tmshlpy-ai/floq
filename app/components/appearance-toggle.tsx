"use client";
import { useEffect, useState } from "react";
export default function AppearanceToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const initial = window.localStorage.getItem("floq-theme") === "dark";
    setDark(initial);
    document.documentElement.dataset.theme = initial ? "dark" : "light";
  }, []);
  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    window.localStorage.setItem("floq-theme", next ? "dark" : "light");
  }
  return <button className="appearance-toggle" type="button" onClick={toggle} aria-pressed={dark} aria-label={dark ? "نهاري، تفعيل الوضع النهاري" : "ليلي، تفعيل الوضع الليلي"} title={dark ? "الوضع النهاري" : "الوضع الليلي"}>{dark ? "☀️" : "🌙"}<span>{dark ? "نهاري" : "ليلي"}</span></button>;
}

"use client";
import { useEffect, useState } from "react";

// Retire this app's old service worker so it cannot serve stale pages or branding.
export default function ServiceWorkerRegistration() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");

    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.getRegistrations().then((registrations) =>
        Promise.all(registrations.filter((registration) => {
          const scopePath = new URL(registration.scope).pathname;
          return basePath ? scopePath.startsWith(`${basePath}/`) : scopePath === "/";
        }).map((registration) => registration.unregister()))
      ).catch(() => undefined);
    }
    if ("caches" in window) {
      void caches.keys().then((keys) =>
        Promise.all(keys.filter((key) => key.startsWith("smart-test-shell-")).map((key) => caches.delete(key)))
      ).catch(() => undefined);
    }

    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return offline ? <div role="status" aria-live="polite" className="network-status">أنت غير متصل — بعض الوظائف تحتاج إلى الإنترنت</div> : null;
}

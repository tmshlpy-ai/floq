"use client";
import { useEffect, useState } from "react";

export default function ServiceWorkerRegistration() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    const manifestHref = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')?.getAttribute("href") ?? "";
    const basePath = manifestHref.replace(/\/manifest\.webmanifest(?:\?.*)?$/, "").replace(/\/$/, "");
    if ("serviceWorker" in navigator && window.location.protocol.startsWith("http")) {
      navigator.serviceWorker.register(`${basePath}/sw.js`, { scope: `${basePath}/` }).catch(() => {
        // The site remains usable as a normal website if installation is unavailable.
      });
    }
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return offline ? <div role="status" aria-live="polite" className="network-status">أنت غير متصل — بعض الوظائف تحتاج إلى الإنترنت</div> : null;
}

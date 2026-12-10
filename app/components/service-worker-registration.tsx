"use client";
import { useEffect, useState } from "react";

export default function ServiceWorkerRegistration() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const updateNetworkStatus = () => setOffline(!navigator.onLine);
    updateNetworkStatus();
    window.addEventListener("online", updateNetworkStatus);
    window.addEventListener("offline", updateNetworkStatus);

    const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");
    let hadController = Boolean(navigator.serviceWorker?.controller);
    let reloadingForUpdate = false;
    let registration: ServiceWorkerRegistration | null = null;

    const updateWorker = () => {
      if (registration && document.visibilityState === "visible") {
        void registration.update().catch(() => undefined);
      }
    };

    const handleControllerChange = () => {
      if (hadController && !reloadingForUpdate) {
        reloadingForUpdate = true;
        window.location.reload();
        return;
      }
      hadController = true;
    };

    if ("serviceWorker" in navigator && window.location.protocol.startsWith("http")) {
      navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange);
      navigator.serviceWorker
        .register(`${basePath}/sw.js`, {
          scope: `${basePath}/`,
          updateViaCache: "none",
        })
        .then((activeRegistration) => {
          registration = activeRegistration;
          updateWorker();
          document.addEventListener("visibilitychange", updateWorker);
        })
        .catch(() => {
          // The site remains usable as a normal website if installation is unavailable.
        });
    }

    return () => {
      window.removeEventListener("online", updateNetworkStatus);
      window.removeEventListener("offline", updateNetworkStatus);
      navigator.serviceWorker?.removeEventListener("controllerchange", handleControllerChange);
      document.removeEventListener("visibilitychange", updateWorker);
    };
  }, []);

  return offline ? (
    <div role="status" aria-live="polite" className="network-status">
      أنت غير متصل — بعض الوظائف تحتاج إلى الإنترنت
    </div>
  ) : null;
}

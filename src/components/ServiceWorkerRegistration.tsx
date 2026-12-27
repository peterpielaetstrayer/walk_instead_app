"use client";

import { useEffect } from "react";

export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) {
      return;
    }

    // Begin preparing offline screens as soon as the app mounts. A blocked
    // worker or failed update must leave the running app intact.
    async function register() {
      try {
        await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        });
      } catch {
        // Offline installation is optional.
      }
    }

    void register();
  }, []);

  return null;
}

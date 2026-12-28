"use client";

import { useEffect, useSyncExternalStore } from "react";

const revision = process.env.NEXT_PUBLIC_WALK_REVISION;
let ready = false;
const listeners = new Set<() => void>();
function setReady(value: boolean) {
  if (ready === value) return;
  ready = value;
  listeners.forEach(notify => notify());
}
function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
}

export function useOfflineReady() {
  return useSyncExternalStore(subscribe, () => ready, () => false);
}

export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !navigator.serviceWorker) return;

    const sw = navigator.serviceWorker;
    const events = new AbortController();
    const { signal } = events;
    let registration: ServiceWorkerRegistration | undefined;
    let checked: ServiceWorker | null = null;

    function check() {
      const worker = sw.controller;
      if (checked !== worker) {
        checked = worker;
        setReady(false);
      }
      // An earlier version can still control the just-updated page. Only a
      // reply from this build certifies that its offline screens are installed.
      worker?.postMessage({ type: "walk-check", revision });
      registration?.waiting?.postMessage({ type: "walk-activate", revision });
    }

    function watchInstall() {
      const worker = registration?.installing;
      worker?.addEventListener("statechange", () => {
        if (worker.state === "installed") worker.postMessage({ type: "walk-activate", revision });
        if (worker.state === "activated") check();
      }, { signal });
      check();
    }

    sw.addEventListener("message", event => {
      if (event.source === sw.controller && event.data?.type === "walk-ready" &&
          event.data.revision === revision) setReady(true);
    }, { signal });
    sw.addEventListener("controllerchange", check, { signal });
    window.addEventListener("pageshow", check, { signal });
    window.addEventListener("focus", check, { signal });

    sw.register("/sw.js", { scope: "/", updateViaCache: "none" }).then(result => {
      if (signal.aborted) return;
      registration = result;
      result.addEventListener("updatefound", watchInstall, { signal });
      watchInstall();
    }).catch(() => {
      // Registration may be unavailable offline. An existing worker can reply.
      check();
    });
    return () => events.abort();
  }, []);

  return null;
}

"use client";

import { useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";

function subscribe(notify: () => void) {
  window.addEventListener("hashchange", notify);
  window.addEventListener("popstate", notify);
  window.addEventListener("pageshow", notify);
  return () => {
    window.removeEventListener("hashchange", notify);
    window.removeEventListener("popstate", notify);
    window.removeEventListener("pageshow", notify);
  };
}

function readFragment(pathname: string) {
  // Next can render the destination before it updates window.location.
  // Distinguish a pending navigation from a genuinely missing record.
  if (window.location.pathname !== pathname) return undefined;
  return new URLSearchParams(window.location.hash.slice(1)).get("id");
}

// A fragment stays out of HTTP requests. Query IDs remain readable for
// bookmarks saved before the change. They may already be in server logs.
export function useSessionId() {
  const pathname = usePathname();
  const legacy = useSearchParams().get("id");
  const local = useSyncExternalStore(subscribe, () => readFragment(pathname), () => undefined);
  return local === undefined ? undefined : local ?? legacy;
}

"use client";

import { useWalkStore } from "@/lib/walk-store";
import type { ReactNode } from "react";

export function HydrationGate({ children }: { children: ReactNode }) {
  const { hydrated, storageError } = useWalkStore();
  if (!hydrated) {
    return (
      <div className="flex flex-1 items-center justify-center px-6 py-16">
        <p role="status" className="text-sm text-[var(--color-text-muted)]">Loading…</p>
      </div>
    );
  }
  return <>
    {storageError && (
      <p role="alert" className="bg-amber-100 px-5 pb-3 pt-[max(0.75rem,var(--safe-top))] text-sm text-amber-950">
        {storageError} Check your history before closing the app.
      </p>
    )}
    {children}
  </>;
}

"use client";

import { InstallProvider } from "./InstallPrompt";
import { WalkStoreProvider } from "@/lib/walk-store";
import type { ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  return <InstallProvider><WalkStoreProvider>{children}</WalkStoreProvider></InstallProvider>;
}

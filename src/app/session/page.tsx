"use client";

import { Suspense } from "react";
import { HydrationGate } from "@/components/HydrationGate";
import { SectionNav } from "@/components/SectionNav";
import { WalkDetailContent } from "@/components/SessionDetail";
import { useSessionId } from "@/lib/useSessionId";

function Session() {
  const id = useSessionId() ?? "";
  return <WalkDetailContent key={id} id={id} />;
}

export default function SessionPage() {
  return (
    <HydrationGate>
      <SectionNav page="detail" />
      <Suspense fallback={null}><Session /></Suspense>
    </HydrationGate>
  );
}

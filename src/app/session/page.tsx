"use client";

import { Suspense } from "react";
import { HydrationGate } from "@/components/HydrationGate";
import { SectionNav } from "@/components/SectionNav";
import { WalkDetailContent } from "@/components/SessionDetail";
import { useSessionId } from "@/lib/useSessionId";

function Session() {
  const id = useSessionId();
  if (id === undefined) return <h1 className="sr-only">Session details</h1>;
  return <WalkDetailContent key={id} id={id ?? ""} />;
}

export default function SessionPage() {
  return (
    <HydrationGate>
      <SectionNav page="detail" />
      <Suspense fallback={null}><Session /></Suspense>
    </HydrationGate>
  );
}

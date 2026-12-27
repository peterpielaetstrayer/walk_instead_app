"use client";

import { use } from "react";
import { SectionNav } from "@/components/SectionNav";
import { HydrationGate } from "@/components/HydrationGate";
import { WalkDetailContent } from "@/components/SessionDetail";

// Retain older bookmarks. New links use the offline /history shell.
export default function WalkDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <HydrationGate>
      <SectionNav page="detail" />
      <WalkDetailContent key={id} id={id} />
    </HydrationGate>
  );
}

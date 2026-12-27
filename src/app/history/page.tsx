"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { WalkDetailContent } from "@/components/SessionDetail";
import Link from "next/link";
import { BookOpen, Shield } from "lucide-react";
import { HydrationGate } from "@/components/HydrationGate";
import { SectionNav } from "@/components/SectionNav";
import { Screen } from "@/components/ui";
import { WalkHistoryItem, WalkSummaryCard } from "@/components/WalkHistory";
import { calculateHistorySummary, sortWalksRecentFirst } from "@/lib/walk-logic";
import { useWalkStore } from "@/lib/walk-store";

export default function HistoryPage() {
  return (
    <HydrationGate>
      <Suspense fallback={null}><HistoryContent /></Suspense>
    </HydrationGate>
  );
}

function HistoryContent() {
  const { data } = useWalkStore();
  const id = useSearchParams().get("id");
  if (id) return <>
    <SectionNav page="detail" />
    <WalkDetailContent key={id} id={id} />
  </>;
  const walks = sortWalksRecentFirst(data.walks);

  return (
    <>
      <SectionNav page="history" />
      <Screen className="pt-5">
        <h1 className="editorial-heading step-heading">History</h1>
        {walks.length === 0 ? (
          <section className="flex flex-1 flex-col items-center justify-center py-14 text-center">
            <span className="mb-5 grid size-16 place-items-center rounded-full bg-[var(--color-primary-subtle)] text-[var(--color-primary)]">
              <BookOpen size={29} strokeWidth={1.5} aria-hidden />
            </span>
            <h2 className="editorial-heading text-[1.65rem]">No pauses yet</h2>
            <p className="mt-3 max-w-64 text-[15px] leading-relaxed text-[var(--color-text-secondary)]">
              You’ll find your past sessions and any thoughts you save here.
            </p>
            <Link
              className="mt-7 inline-flex min-h-12 items-center rounded-full bg-[var(--color-primary)] px-6 py-3 font-semibold text-white hover:bg-[var(--color-primary-hover)]"
              href="/"
            >
              Return home
            </Link>
          </section>
        ) : (
          <>
            <WalkSummaryCard summary={calculateHistorySummary(walks)} />
            <h2 className="mt-9 mb-3 step-kicker">
              Recent sessions
            </h2>
            <ul className="divide-y divide-[var(--color-border)] border-y border-[var(--color-border)]">
              {walks.map((walk) => (
                <li key={walk.id}>
                  <WalkHistoryItem walk={walk} />
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="mt-auto flex items-start gap-2 pt-8 text-sm leading-relaxed text-[var(--color-text-secondary)]">
          <Shield aria-hidden className="mt-0.5 shrink-0" size={16} />
          <span>
            Anyone using this browser can read your notes.{" "}
            <Link href="/settings#privacy" className="font-medium text-[var(--color-primary)] underline underline-offset-3">
              Manage data
            </Link>
          </span>
        </p>
      </Screen>
    </>
  );
}

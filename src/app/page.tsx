"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Footprints, Leaf, Settings } from "lucide-react";
import { HydrationGate } from "@/components/HydrationGate";
import { AppIconMark, Shore } from "@/components/Illustration";
import { PrimaryButton, TextLink } from "@/components/Buttons";
import { SafetyNote } from "@/components/ui";
import { useWalkStore } from "@/lib/walk-store";
import { useClock } from "@/lib/useClock";
import { isStaleActiveWalk, isTargetReached } from "@/lib/walk-logic";
import type { WalkMode } from "@/lib/types";

export default function HomePage() {
  return <HydrationGate><HomeContent /></HydrationGate>;
}

function HomeContent() {
  const router = useRouter();
  const { activeWalk, startWalk, data } = useWalkStore();
  const now = useClock();
  const stale = !!activeWalk && isStaleActiveWalk(activeWalk, now);
  const resume = activeWalk && !stale ? activeWalk : null;
  const still = resume?.mode === "still";
  const elapsed = resume && isTargetReached(resume.startedAt, resume.targetDurationSeconds, now);
  const minutes = Math.round((resume?.targetDurationSeconds ?? data.settings.defaultDurationSeconds) / 60);
  const begin = (mode: WalkMode) => {
    startWalk({ mode, fresh: !!activeWalk });
    router.push("/walk");
  };
  const Icon = still ? Leaf : Footprints;
  return (
    <>
      <header className="brandbar">
        <div className="flex min-w-0 items-center gap-2.5 text-[var(--color-primary)]">
          <AppIconMark size={33} />
          <span className="editorial-heading font-medium text-[clamp(1.25rem,5.5vw,1.32rem)] tracking-tight">Walk Instead</span>
        </div>
        <nav className="flex" aria-label="My app">
          <Link prefetch={false} href="/history" className="nav-icon" aria-label="History"><BookOpen aria-hidden size={21} /></Link>
          <Link prefetch={false} href="/settings" className="nav-icon" aria-label="Settings"><Settings aria-hidden size={21} /></Link>
        </nav>
      </header>
      <main className="home text-center flex flex-1 flex-col">
        <Shore />
        <div className="home-copy">
          <h1 className="editorial-heading home-title">
            {resume ? <>Take your <em>time.</em></> : <>You don&apos;t have to <em>decide yet.</em></>}
          </h1>
          <p className="home-intro">
            {resume
              ? elapsed ? "Your timer is up. Finish whenever you’re ready." : "Your timer is running. You can finish at any time."
              : <>Take a short walk.<br />Come back when you’re ready.</>}
          </p>
        </div>
        <div className="home-actions">
          <PrimaryButton
            onClick={() => resume ? router.push("/walk") : begin("walk")}
            className="main-action"
          >
            <Icon size={21} strokeWidth={1.9} aria-hidden />
            {resume ? still ? "Return to my pause" : "Return to my walk" : "Begin walking"}
          </PrimaryButton>
          <p className="mt-3 text-sm text-[var(--color-text-secondary)]">
            {minutes} minutes · {still ? "Stay where you are" : "No route required"}
          </p>
          {resume ? (
            <TextLink className="mt-3" onClick={() => begin(still ? "still" : "walk")}>
              Start fresh instead
            </TextLink>
          ) : (
            <TextLink className="mt-3 inline-flex items-center justify-center gap-2" onClick={() => begin("still")}>
              <Leaf size={18} aria-hidden /> Pause in place
            </TextLink>
          )}
          {stale && (
            <p className="text-sm text-[var(--color-text-secondary)]">
              <Link prefetch={false} href="/walk" className="inline-flex min-h-11 items-center underline underline-offset-4">
                Review your unfinished {activeWalk?.mode === "still" ? "pause" : "walk"}
              </Link>
            </p>
          )}
        </div>
        <SafetyNote className="home-safety" />
      </main>
    </>
  );
}

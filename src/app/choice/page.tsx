"use client";

import { Suspense } from "react";
import { useRouter } from "next/navigation";
import { useSessionId } from "@/lib/useSessionId";
import { ArrowRight, PenLine } from "lucide-react";
import { HydrationGate } from "@/components/HydrationGate";
import { ScreenHeader } from "@/components/ScreenHeader";
import { PrimaryButton, SecondaryButton, TextLink } from "@/components/Buttons";
import { Screen } from "@/components/ui";
import { Shore } from "@/components/Illustration";
import { useWalkStore } from "@/lib/walk-store";

export default function ChoicePage() {
  return <HydrationGate><Suspense fallback={null}><ChoiceContent /></Suspense></HydrationGate>;
}

function ChoiceContent() {
  const router = useRouter();
  const id = useSessionId();
  const { getWalk, startWalk, activeWalk } = useWalkStore();
  if (id === undefined) return <h1 className="sr-only">What feels right now?</h1>;
  const walk = getWalk(id ?? "");
  const home = () => router.replace("/");
  if (!walk || walk.status !== "completed") {
    return <Screen className="justify-center">
      <h1 className="editorial-heading step-heading">Your next step is yours.</h1>
      <PrimaryButton className="mt-8" onClick={home}>Return home</PrimaryButton>
    </Screen>;
  }
  const anotherPause = () => {
    startWalk({ mode: walk.mode });
    router.replace("/walk");
  };
  return <>
    <ScreenHeader onClose={home} />
    <main className="flex flex-1 flex-col justify-evenly pb-[max(1.25rem,var(--safe-bottom))] text-center">
      <div className="finish-art"><Shore /></div>
      <div className="mt-4 px-5">
        <h1 className="editorial-heading step-heading">What feels right <em>now?</em></h1>
        <p className="step-copy mx-auto mt-4">Whatever you’re feeling, what comes next is your choice.</p>
      </div>
      <div className="flex flex-col items-center gap-3 px-6 pt-8">
        <PrimaryButton onClick={home} className="min-h-14">Return to my day <ArrowRight size={19} aria-hidden /></PrimaryButton>
        <SecondaryButton onClick={anotherPause} className="min-h-14">
          {activeWalk ? "Resume current pause" : walk.mode === "still" ? "Pause in place again" : "Take another walk"}
        </SecondaryButton>
        <TextLink className="inline-flex items-center gap-2" onClick={() => router.push(`/reflection#id=${encodeURIComponent(walk.id)}`)}>
          <PenLine size={17} aria-hidden />{walk.note ? "Edit saved thought" : "Save a thought"}
        </TextLink>
      </div>
    </main>
  </>;
}

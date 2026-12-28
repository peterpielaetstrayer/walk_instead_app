"use client";

import { Suspense, useState } from "react";
import { useRouter } from "next/navigation";
import { useSessionId } from "@/lib/useSessionId";
import { HydrationGate } from "@/components/HydrationGate";
import { ScreenHeader } from "@/components/ScreenHeader";
import { PrimaryButton, TextLink } from "@/components/Buttons";
import { Rating } from "@/components/Selectors";
import { Screen } from "@/components/ui";
import { useWalkStore } from "@/lib/walk-store";
import { STATE_AFTER_LABELS, USEFUL_PAUSE_LABELS, type StateAfter, type UsefulPause } from "@/lib/types";

export default function CheckInPage() {
  return <HydrationGate><Suspense fallback={null}><CheckInContent /></Suspense></HydrationGate>;
}

const question = "Did this pause give you more room to choose?";

function CheckInContent() {
  const { activeWalk } = useWalkStore();
  const id = useSessionId();
  if (id === undefined) return <h1 className="sr-only">Optional check-in</h1>;
  const walkId = id ?? activeWalk?.id;
  return <CheckInForm key={walkId} id={walkId} />;
}

function CheckInForm({ id }: { id?: string }) {
  const router = useRouter();
  const { getWalk, completeWalkCheckIn, endActiveWalkForCheckIn } = useWalkStore();
  const walk = id ? getWalk(id) : undefined;
  const [stateAfter, setStateAfter] = useState<StateAfter | undefined>(walk?.stateAfter);
  const [choiceRoom, setChoiceRoom] = useState<UsefulPause | undefined>(walk?.choiceRoom);
  if (!walk || walk.status === "abandoned") {
    return <Screen className="justify-center">
      <h1 className="editorial-heading step-heading">This pause is no longer available.</h1>
      <PrimaryButton className="mt-6" onClick={() => router.replace("/")}>Return home</PrimaryButton>
    </Screen>;
  }
  const next = (skip: boolean) => {
    if (!skip) completeWalkCheckIn(walk.id, { stateAfter, choiceRoom });
    else if (walk.status === "active") endActiveWalkForCheckIn(walk.id);
    router.replace(`/choice#id=${encodeURIComponent(walk.id)}`);
  };

  return <>
    <ScreenHeader onClose={() => next(true)} trailing={<span className="w-11" aria-hidden />} />
    <Screen className="checkin justify-evenly">
      <div className="pt-3">
        <p className="step-kicker">Optional check-in</p>
        <h1 className="editorial-heading step-heading mt-4">{question}</h1>
        <p className="step-copy mt-3">It’s okay if you feel exactly the same.</p>
      </div>
      <div className="py-6">
        <Rating name="choice" label={question} value={choiceRoom} onChange={setChoiceRoom} labels={USEFUL_PAUSE_LABELS} />
        <details className="mt-3">
          <summary className="min-h-12 py-3 text-[var(--color-primary)] font-medium">How do you feel now?</summary>
          <Rating name="feeling" label="How do you feel now?" value={stateAfter} onChange={setStateAfter} labels={STATE_AFTER_LABELS} />
        </details>
      </div>
      <div className="flex flex-col items-center gap-1">
        <PrimaryButton className="min-h-14" onClick={() => next(false)}>Continue</PrimaryButton>
        <TextLink onClick={() => next(true)}>Skip check-in</TextLink>
      </div>
    </Screen>
  </>;
}

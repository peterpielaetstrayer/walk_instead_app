"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Footprints, Leaf, PenLine } from "lucide-react";
import { HydrationGate } from "@/components/HydrationGate";
import { ScreenHeader } from "@/components/ScreenHeader";
import { PrimaryButton, SecondaryButton, TextLink } from "@/components/Buttons";
import { ProgressTimer } from "@/components/ProgressTimer";
import { BottomSheet, ConfirmationDialog } from "@/components/Dialog";
import { Screen } from "@/components/ui";
import { formatStaleWalkLabel } from "@/lib/format";
import { getRecoveryAction } from "@/lib/walk-logic";
import { useWalkStore } from "@/lib/walk-store";
import { useClock } from "@/lib/useClock";

export default function WalkPage() {
  return <HydrationGate><WalkContent /></HydrationGate>;
}

function WalkContent() {
  const { activeWalk } = useWalkStore();
  const router = useRouter();
  if (!activeWalk) {
    return (
      <Screen className="justify-center">
        <h1 className="editorial-heading text-3xl">No pause is active.</h1>
        <PrimaryButton className="mt-6" onClick={() => router.replace("/")}>Return home</PrimaryButton>
      </Screen>
    );
  }
  return <Session key={activeWalk.id} />;
}

function Session() {
  const router = useRouter();
  const { activeWalk, startWalk, updateWalk, endActiveWalkForCheckIn, abandonWalk, storageError } = useWalkStore();
  const now = useClock();
  const [endConfirm, setEndConfirm] = useState(false);
  const [thoughtOpen, setThoughtOpen] = useState(false);
  const [draftThought, setDraftThought] = useState("");
  const [continuing, setContinuing] = useState(false);
  if (!activeWalk) return null;

  const still = activeWalk.mode === "still";
  const noun = still ? "pause" : "walk";
  const Icon = still ? Leaf : Footprints;
  const keep = still ? "Keep pausing" : "Keep walking";
  const state = getRecoveryAction(activeWalk, now);
  const ready = state === "check-in" && !continuing;
  const minutes = Math.round(activeWalk.targetDurationSeconds / 60);
  const goCheckIn = () => {
    endActiveWalkForCheckIn(activeWalk.id);
    router.replace(`/check-in#id=${encodeURIComponent(activeWalk.id)}`);
  };
  const openThought = () => {
    setDraftThought(activeWalk.note ?? "");
    setThoughtOpen(true);
  };
  const saveThought = () => {
    updateWalk(activeWalk.id, { note: draftThought.trim() || undefined });
    setThoughtOpen(false);
  };

  if (state === "stale" && !thoughtOpen && !endConfirm) {
    return <>
      <ScreenHeader onClose={() => router.replace("/")} trailing={<span className="w-11" />} />
      <Screen className="justify-center">
        <h1 className="editorial-heading step-heading">A fresh start?</h1>
        <p className="mt-4 step-copy">
          Your last {noun} began {formatStaleWalkLabel(activeWalk.startedAt)}.
          Start again and keep your old notes in History. We won’t guess how long you spent.
        </p>
        <div className="mt-9 flex flex-col gap-3">
          <PrimaryButton onClick={() => startWalk({ fresh: true, mode: "walk" })}>Begin a new walk</PrimaryButton>
          <SecondaryButton onClick={() => startWalk({ fresh: true, mode: "still" })}>Pause in place</SecondaryButton>
          <TextLink onClick={goCheckIn}>Finish the earlier {noun} and check in</TextLink>
          <TextLink onClick={() => { abandonWalk(activeWalk.id); router.replace("/"); }}>
            Mark as unfinished
          </TextLink>
        </div>
      </Screen>
    </>;
  }

  return (
    <>
      <ScreenHeader onClose={() => router.replace("/")} />
      <Screen className="session justify-evenly text-center">
        <div className="py-3">
          <p className="step-kicker flex items-center justify-center gap-2">
            <Icon size={17} aria-hidden /> {still ? "Pause in place" : "Walk in progress"}
          </p>
          <div role="status" className="sr-only">
            {ready ? `${minutes} minutes complete. Check in or ${keep.toLowerCase()}.` : ""}
          </div>
          <h1 className="editorial-heading step-heading mt-5">
            {ready ? "Take your time." : continuing ? "At your own pace." : "The pause has begun."}
          </h1>
          <p className="step-copy mx-auto mt-4">
            {ready ? "Check in now or continue as long as you like."
              : still ? "Settle in. Nothing needs to be solved right now."
              : "Walk at your own pace. Nothing needs to be solved right now."}
          </p>
        </div>
        <div className="py-6">
          <ProgressTimer startedAt={activeWalk.startedAt} targetDurationSeconds={activeWalk.targetDurationSeconds} now={now} />
          <p className="mx-auto mt-5 max-w-xs text-sm leading-relaxed text-[var(--color-text-secondary)]">
            You can put your phone away. Come back when you’re ready.
          </p>
        </div>
        <div className="mt-3 flex flex-col gap-2">
          {ready ? <>
            <PrimaryButton className="min-h-14" onClick={goCheckIn}>Check in</PrimaryButton>
            <SecondaryButton onClick={() => setContinuing(true)}>{keep}</SecondaryButton>
          </> : null}
          {ready ? (
            <TextLink onClick={openThought}>{activeWalk.note ? "Edit saved thought" : "Save a thought"}</TextLink>
          ) : <>
            <SecondaryButton className="min-h-14" onClick={openThought}>
              <PenLine aria-hidden size={18} /> {activeWalk.note ? "Edit saved thought" : "Save a thought"}
            </SecondaryButton>
            <TextLink onClick={() => state === "check-in" ? goCheckIn() : setEndConfirm(true)}>
              {state === "check-in" ? "Finish now" : "Finish early"}
            </TextLink>
          </>}
        </div>
      </Screen>

      <ConfirmationDialog
        open={endConfirm}
        title={`Finish this ${noun}?`}
        onClose={() => setEndConfirm(false)}
        actions={<>
          <PrimaryButton onClick={goCheckIn}>Finish now</PrimaryButton>
          <SecondaryButton onClick={() => setEndConfirm(false)}>{keep}</SecondaryButton>
        </>}
      >
        Even a short pause counts. You can skip the check-in.
      </ConfirmationDialog>
      <BottomSheet open={thoughtOpen} title="Keep the thought" onClose={() => setThoughtOpen(false)}>
        <p className="mb-4 text-sm leading-relaxed text-[var(--color-text-secondary)]">
          Your timer keeps going. {still ? "Write as much or as little as you like." : "Stop somewhere safe before typing."}
        </p>
        <label className="block text-sm font-medium" htmlFor="walk-thought">What came to mind?</label>
        <textarea
          id="walk-thought"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          rows={4}
          maxLength={2000}
          value={draftThought}
          onChange={(event) => setDraftThought(event.target.value)}
          placeholder="A thought, feeling or idea…"
          className="mt-2 w-full rounded-[var(--radius-md)] border border-[var(--color-control-border)] p-3"
        />
        <p className="mt-2 mb-4 text-sm text-[var(--color-text-muted)]">
          {storageError ? "Storage issue. This note may be lost when you leave." : "Saved only in this browser on this device."}
        </p>
        <PrimaryButton onClick={saveThought}>Save and return to my {noun}</PrimaryButton>
        <div className="mt-2 text-center">
          <TextLink onClick={() => setThoughtOpen(false)}>Go back without saving</TextLink>
        </div>
      </BottomSheet>
    </>
  );
}

"use client";

import { Suspense, useState } from "react";
import { useRouter } from "next/navigation";
import { useSessionId } from "@/lib/useSessionId";
import { HydrationGate } from "@/components/HydrationGate";
import { ScreenHeader } from "@/components/ScreenHeader";
import { PrimaryButton, TextLink } from "@/components/Buttons";
import { Screen } from "@/components/ui";
import { useWalkStore } from "@/lib/walk-store";

export default function ReflectionPage() {
  return <HydrationGate><Suspense fallback={null}><ReflectionContent /></Suspense></HydrationGate>;
}

function ReflectionContent() {
  const id = useSessionId();
  if (id === undefined) return <h1 className="sr-only">Keep a thought</h1>;
  return <ReflectionEditor key={id} id={id ?? ""} />;
}

// Navigating between saved links must never move a draft to another record.
function ReflectionEditor({ id }: { id: string }) {
  const router = useRouter();
  const { getWalk, updateWalk } = useWalkStore();
  const walk = getWalk(id);
  // Keep unsubmitted text in the editor only. No second copy in session storage.
  const [note, setNote] = useState(walk?.note ?? "");
  if (!walk) {
    return <Screen className="justify-center">
      <h1 className="editorial-heading step-heading">This pause could not be found.</h1>
      <PrimaryButton className="mt-6" onClick={() => router.replace("/")}>Return home</PrimaryButton>
    </Screen>;
  }
  const close = () => router.replace(`/choice#id=${encodeURIComponent(id)}`);
  const save = () => {
    updateWalk(id, { note: note.trim() || undefined });
    close();
  };
  return <>
    <ScreenHeader onBack={close} trailing={<span className="w-11" aria-hidden />} />
    <Screen className="pt-6">
      <h1 className="editorial-heading step-heading">Keep a thought.</h1>
      <p className="mt-4 step-copy">Anything you’d like to remember from this pause?</p>
      <label className="mt-6 block">
        <span className="sr-only">Reflection note</span>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={6}
          autoComplete="off" autoCorrect="off" spellCheck={false}
          maxLength={Math.max(2000, walk.note?.length ?? 0)}
          className="w-full rounded-[var(--radius-md)] border border-[var(--color-control-border)] bg-[var(--color-surface)] p-4" />
      </label>
      <p className="my-4 text-sm text-[var(--color-text-muted)]">Only saved when you tap Save. Anyone who uses this browser can read your saved notes.</p>
      <PrimaryButton onClick={save}>Save</PrimaryButton>
      <TextLink className="mt-2" onClick={close}>Cancel</TextLink>
    </Screen>
  </>;
}

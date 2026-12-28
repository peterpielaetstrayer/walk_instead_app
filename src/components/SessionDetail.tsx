"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { PrimaryButton, SecondaryButton } from "@/components/Buttons";
import { ConfirmationDialog } from "@/components/Dialog";
import { Screen } from "@/components/ui";
import { pauseDuration, pauseStatus, pauseTitle } from "@/components/WalkHistory";
import {
  STATE_AFTER_LABELS,
  TRIGGER_LABELS,
  USEFUL_PAUSE_LABELS,
  type WalkTrigger,
} from "@/lib/types";
import { formatWalkDateTime } from "@/lib/format";
import { useWalkStore } from "@/lib/walk-store";

const editLink =
  "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-1 text-sm font-medium text-[var(--color-primary)] hover:underline underline-offset-4";
const field =
  "mt-2 min-h-12 w-full rounded-[var(--radius-md)] border border-[var(--color-control-border)] bg-[var(--color-surface)] p-3 text-base text-[var(--color-text)]";

export function WalkDetailContent({ id }: { id: string }) {
  const router = useRouter();
  const { getWalk, updateWalk, deleteWalk, setWalkTrigger } = useWalkStore();
  const walk = getWalk(id);
  const [dialog, setDialog] = useState<"trigger" | "note" | "delete" | null>(null);
  const [note, setNote] = useState("");
  const [trigger, setTrigger] = useState<WalkTrigger | "">("");
  const [custom, setCustom] = useState("");
  const close = () => {
    setDialog(null);
    setNote("");
    setCustom("");
  };

  if (!walk) {
    return (
      <Screen className="justify-center">
        <h1 className="editorial-heading text-3xl">Session unavailable</h1>
        <p className="mt-3 text-[var(--color-text-secondary)]">
          There’s no record of this session in the app on this device.
        </p>
        <Link href="/history" className={`mt-4 ${editLink}`}>Back to history</Link>
      </Screen>
    );
  }

  const duration = pauseDuration(walk);
  const triggerLabel = walk.trigger === "other" && walk.customTrigger
    ? walk.customTrigger
    : walk.trigger && TRIGGER_LABELS[walk.trigger];
  const details = [
    ["Status", pauseStatus(walk)],
    ["Session length", duration ?? (walk.status !== "active" ? "Unknown" : null)],
    ["More room to choose", walk.choiceRoom && USEFUL_PAUSE_LABELS[walk.choiceRoom]],
    ["How you felt", walk.stateAfter && STATE_AFTER_LABELS[walk.stateAfter]],
    ["Useful pause", walk.usefulPause && USEFUL_PAUSE_LABELS[walk.usefulPause]],
  ];

  return (
    <>
      <Screen className="pt-5">
        <h1 className="editorial-heading step-heading">
          {pauseTitle(walk)}
        </h1>
        <p className="mt-2 text-[var(--color-text-secondary)]">
          {formatWalkDateTime(walk.startedAt)}{walk.isPractice && " · Practice"}
        </p>
        <dl className="mt-7 divide-y divide-[var(--color-border)] rounded-[var(--radius-lg)] bg-[var(--color-primary-subtle)] px-4">
          {details.map(([label, value]) => value && (
            <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-3 text-[15px]">
              <dt className="text-[var(--color-text-secondary)]">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        {walk.status === "active" && (
          <Link className={`mt-3 ${editLink}`} href="/walk">Return to this session</Link>
        )}

        <section className="mt-7 border-b border-[var(--color-border)] pb-5">
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <h2 className="editorial-heading text-2xl">Thought</h2>
            <button
              type="button"
              className={editLink}
              onClick={() => {
                setNote(walk.note ?? "");
                setDialog("note");
              }}
            >
              <Pencil aria-hidden size={15} /> {walk.note ? "Edit note" : "Add note"}
            </button>
          </div>
          <p className="mt-1 leading-relaxed whitespace-pre-wrap text-[var(--color-text-secondary)] [overflow-wrap:anywhere]">
            {walk.note || "No note saved."}
          </p>
        </section>
        <section className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <h2 className="editorial-heading text-2xl">Trigger</h2>
            <button
              type="button"
              className={editLink}
              onClick={() => {
                setTrigger(walk.trigger ?? "");
                setCustom(walk.customTrigger ?? "");
                setDialog("trigger");
              }}
            >
              <Pencil aria-hidden size={15} /> {triggerLabel ? "Edit trigger" : "Add trigger"}
            </button>
          </div>
          <p className="mt-1 leading-relaxed text-[var(--color-text-secondary)] [overflow-wrap:anywhere]">
            {triggerLabel || "No trigger saved."}
          </p>
        </section>
        <div className="mt-auto pt-10">
          <button
            type="button"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg text-[15px] font-medium text-[#8a4032] hover:underline underline-offset-4"
            onClick={() => setDialog("delete")}
          >
            <Trash2 aria-hidden size={16} /> Delete session
          </button>
        </div>
      </Screen>

      <ConfirmationDialog
        open={dialog === "trigger"}
        title={triggerLabel ? "Edit trigger" : "Add trigger"}
        onClose={close}
        actions={
          <>
            <PrimaryButton onClick={() => {
              setWalkTrigger(id, trigger || undefined, trigger === "other" ? custom.trim() || undefined : undefined);
              close();
            }}>
              Save
            </PrimaryButton>
            <SecondaryButton onClick={close}>Cancel</SecondaryButton>
          </>
        }
      >
        <label className="block">
          What prompted this pause?
          <select
            className={field}
            value={trigger}
            onChange={(event) => setTrigger(event.target.value as WalkTrigger | "")}
          >
            <option value="">No trigger</option>
            {Object.entries(TRIGGER_LABELS).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </label>
        {trigger === "other" && (
          <label className="mt-3 block">
            In your own words (optional)
            <input
              className={field}
              value={custom}
              onChange={(event) => setCustom(event.target.value)}
              maxLength={80}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
            />
          </label>
        )}
      </ConfirmationDialog>

      <ConfirmationDialog
        open={dialog === "note"}
        title={walk.note ? "Edit note" : "Add note"}
        onClose={close}
        actions={
          <>
            <PrimaryButton onClick={() => {
              updateWalk(id, { note: note.trim() || undefined });
              close();
            }}>
              {walk.note && !note.trim() ? "Remove note" : "Save"}
            </PrimaryButton>
            <SecondaryButton onClick={close}>Cancel</SecondaryButton>
          </>
        }
      >
        <label>
          Anyone using this browser can see your note.
          <textarea
            className={`${field} max-h-[30dvh] resize-y`}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            rows={4}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={Math.max(2000, walk.note?.length ?? 0)}
            aria-label="Note"
          />
        </label>
      </ConfirmationDialog>

      <ConfirmationDialog
        open={dialog === "delete"}
        title="Delete this session?"
        onClose={close}
        actions={
          <>
            <SecondaryButton onClick={close}>Keep it</SecondaryButton>
            <PrimaryButton onClick={() => {
              close();
              if (deleteWalk(id)) router.replace("/history");
            }}>
              Delete
            </PrimaryButton>
          </>
        }
      >
        This removes the session and its note from this browser. You can’t undo it.
      </ConfirmationDialog>
    </>
  );
}

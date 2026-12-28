import Link from "next/link";
import { ChevronRight, Footprints, Leaf, NotebookPen } from "lucide-react";
import type { WalkEvent } from "@/lib/types";
import { formatDurationHuman, formatWalkDateTime } from "@/lib/format";
import { recordedSeconds, type HistorySummary } from "@/lib/walk-logic";

export function pauseDuration(walk: WalkEvent) {
  const seconds = recordedSeconds(walk);
  if (seconds == null) return null;
  return formatDurationHuman(seconds);
}

export function pauseStatus(walk: WalkEvent) {
  if (walk.status === "active") return "Open";
  return walk.status === "completed" ? "Completed" : "Unfinished";
}

export function pauseTitle(walk: WalkEvent) {
  return walk.mode === "still" ? "Pause in place" : "Walk";
}

export function WalkHistoryItem({ walk }: { walk: WalkEvent }) {
  const Icon = walk.mode === "still" ? Leaf : Footprints;
  const meta = [
    pauseTitle(walk),
    walk.isPractice && "Practice",
    walk.status === "completed" ? pauseDuration(walk) : pauseStatus(walk),
  ].filter(Boolean).join(" · ");

  return (
    <Link
      href={`/session#id=${encodeURIComponent(walk.id)}`}
      prefetch={false}
      className="flex min-h-20 items-center gap-3 rounded-sm py-4 transition-colors hover:bg-[var(--color-surface)]"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--color-primary-subtle)] text-[var(--color-primary)]">
        <Icon aria-hidden size={19} strokeWidth={1.65} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{formatWalkDateTime(walk.startedAt)}</span>
        <span className="mt-1 block text-sm text-[var(--color-text-secondary)]">{meta}</span>
      </span>
      {walk.note && (
        <>
          <NotebookPen aria-hidden className="shrink-0 text-[var(--color-text-muted)]" size={16} />
          <span className="sr-only">Includes a note</span>
        </>
      )}
      <ChevronRight aria-hidden className="shrink-0 text-[var(--color-primary)]" size={18} />
    </Link>
  );
}

export function WalkSummaryCard({ summary }: { summary: HistorySummary }) {
  const { momentsInterrupted, hasEnoughForChoiceSummary, choiceRoomCount, completedWithChoiceRoom } = summary;
  if (!momentsInterrupted) return null;

  return (
    <div className="mt-5 rounded-[var(--radius-lg)] bg-[var(--color-primary-subtle)] px-5 py-4">
      <p className="text-base text-[var(--color-primary)]">
        <span className="font-semibold">{momentsInterrupted}</span>{" "}
        {momentsInterrupted === 1 ? "completed pause" : "completed pauses"}
      </p>
      {hasEnoughForChoiceSummary && (
        <p className="mt-2 text-[15px] leading-relaxed">
          When asked about having more room to choose, you answered “Yes” or
          “Somewhat” on {choiceRoomCount} of {completedWithChoiceRoom} check-ins.
        </p>
      )}
    </div>
  );
}

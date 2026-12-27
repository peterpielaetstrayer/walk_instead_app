import { formatTimerDisplay } from "@/lib/format";
import { getDisplaySeconds, getTimerProgress } from "@/lib/walk-logic";

export function ProgressTimer({ startedAt, targetDurationSeconds, now }: {
  startedAt: string;
  targetDurationSeconds: number;
  now: number;
}) {
  const display = getDisplaySeconds(startedAt, targetDurationSeconds, now);
  const progress = getTimerProgress(startedAt, targetDurationSeconds, now);
  const seconds = formatTimerDisplay(display.seconds);
  const label = display.mode !== "overtime" ? "remaining" : "elapsed";
  return (
    <div className="mx-auto max-w-[20rem]">
      <div role="timer" aria-live="off" aria-atomic="true">
        <p className={`timer-readout ${seconds.length > 5 ? "long" : ""}`}>{seconds}</p>
        <p className="mt-2 text-sm text-[var(--color-text-muted)]">{label}</p>
      </div>
      <div role="progressbar" aria-label="Timer progress" aria-valuemin={0} aria-valuemax={100}
        aria-valuenow={Math.floor(progress * 100)}
        className="relative mx-3 mt-7 h-1.5 rounded-full bg-[var(--color-border)]">
        <div className="relative h-full rounded-full bg-[var(--color-primary)] motion-safe:transition-[width] duration-500"
          style={{ width: `${progress * 100}%` }}>
          <span className="absolute top-1/2 right-0 size-4 translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--color-primary)] bg-[#f6c36c]" />
        </div>
      </div>
    </div>
  );
}

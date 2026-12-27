import { describe, expect, it } from "vitest";
import { parseAppData, serializeAppData } from "./storage";
import { DEFAULT_APP_DATA, STALE_WALK_THRESHOLD_MS, type WalkEvent } from "./types";
import { abandonWalkEvent, calculateHistorySummary, createWalkEvent, endWalkEvent } from "./walk-logic";

const startedAt = "2026-12-01T12:00:00.000Z";
const active = createWalkEvent({ id: "a", startedAt, targetDurationSeconds: 600 });
const staleEnd = new Date(Date.parse(startedAt) + STALE_WALK_THRESHOLD_MS).toISOString();

describe("duration recovery", () => {
  it.each([endWalkEvent, abandonWalkEvent])("omits stale time while retaining ordinary overtime and notes", (close) => {
    const input = { ...active, note: "Keep me" };
    const closed = close(input, staleEnd);
    expect(closed).not.toHaveProperty("actualDurationSeconds");
    expect(closed.note).toBe(input.note);
    expect(close(input, "2026-12-01T12:15:00Z").actualDurationSeconds).toBe(900);
    expect(close(input, "2026-12-01T11:00:00Z").actualDurationSeconds).toBeUndefined();
  });

  it("does not report stale legacy timestamps or invalid durations as time spent", () => {
    const old = { ...endWalkEvent(active, staleEnd), actualDurationSeconds: 600 };
    const records = [old, ...[21600, 90000, -5, Infinity, 0.3].map((seconds, i) => ({
      ...old, id: String(i), endedAt: undefined, actualDurationSeconds: seconds,
    }))];
    expect(calculateHistorySummary(records).totalWalkingSeconds).toBe(0);
    const parsed = parseAppData({ ...DEFAULT_APP_DATA, walks: records });
    expect(parsed.ok).toBe(true);
    expect(parsed.data.walks.every((item) => item.actualDurationSeconds === undefined)).toBe(true);
    expect(calculateHistorySummary(parsed.data.walks).totalPauseSeconds).toBe(0);
  });
});

describe("legacy and new session records", () => {
  it("retains old usefulness separately from choice and counts still time only toward all pauses", () => {
    const legacy: WalkEvent = {
      ...endWalkEvent(active, "2026-12-01T12:12:00Z"), usefulPause: "yes", mode: undefined,
    };
    const still: WalkEvent = { ...legacy, id: "b", mode: "still", choiceRoom: "no", usefulPause: undefined };
    const yes: WalkEvent = { ...still, id: "c", choiceRoom: "somewhat" };
    const data = { ...DEFAULT_APP_DATA, walks: [legacy, still, yes] };
    const parsed = parseAppData(JSON.parse(serializeAppData(data)));
    expect(parsed.ok).toBe(true);
    expect(parsed.data.walks[0]).toMatchObject({ mode: "walk", usefulPause: "yes" });
    expect(parsed.data.walks[0].choiceRoom).toBeUndefined();
    expect(calculateHistorySummary(parsed.data.walks)).toMatchObject({
      momentsInterrupted: 3, totalWalkingSeconds: 720, totalPauseSeconds: 2160,
      completedWithChoiceRoom: 2, choiceRoomCount: 1, hasEnoughForChoiceSummary: true,
      completedWithPauseRating: 1, usefulPauseCount: 1,
    });
  });

  it("does not count invalid answers, broken timers, or duplicate IDs", () => {
    const parsed = parseAppData({
      ...DEFAULT_APP_DATA,
      walks: [
        { ...active, mode: "invalid", choiceRoom: "invalid" },
        active,
        { ...active, id: "bad-start", startedAt: "invalid" },
        { ...active, id: "bad-target", targetDurationSeconds: -1 },
      ],
    });
    expect(parsed.ok).toBe(false);
    expect(parsed.data.walks).toEqual([active]);
  });
});

import {
  DATA_VERSION,
  DEFAULT_APP_DATA,
  DEFAULT_SETTINGS,
  INTENTION_PRESETS,
  STORAGE_KEY,
  type AppData,
  type ImplementationIntention,
  type StateAfter,
  type UsefulPause,
  type UserSettings,
  type WalkEvent,
  type WalkStatus,
  type WalkTrigger,
} from "./types";
import { recordedSeconds } from "./walk-logic";

export type StorageResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; data: T };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isWalkStatus(value: unknown): value is WalkStatus {
  return value === "active" || value === "completed" || value === "abandoned";
}

function isWalkTrigger(value: unknown): value is WalkTrigger {
  return (
    value === "craving" ||
    value === "scrolling" ||
    value === "spiraling" ||
    value === "stuck" ||
    value === "angry" ||
    value === "restless" ||
    value === "other"
  );
}

function isStateAfter(value: unknown): value is StateAfter {
  return value === "better" || value === "same" || value === "worse";
}

function isUsefulPause(value: unknown): value is UsefulPause {
  return value === "yes" || value === "somewhat" || value === "no";
}

function parseIntention(value: unknown): ImplementationIntention | undefined {
  if (!isRecord(value)) return undefined;
  const preset = INTENTION_PRESETS.find((option) => option === value.preset);
  const customText =
    typeof value.customText === "string" ? value.customText : undefined;
  if (!preset && !customText) return undefined;
  return { preset, customText };
}

function isDuration(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 60 && value <= 3600;
}

function parseWalkEvent(value: unknown): WalkEvent | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== "string" || !value.id) return null;
  if (typeof value.startedAt !== "string" || !Number.isFinite(Date.parse(value.startedAt))) return null;
  if (!isDuration(value.targetDurationSeconds)) return null;
  if (!isWalkStatus(value.status)) return null;
  if (typeof value.isPractice !== "boolean") return null;
  if (typeof value.createdAt !== "string") return null;
  if (typeof value.updatedAt !== "string") return null;

  const walk: WalkEvent = {
    id: value.id,
    mode: value.mode === "still" ? "still" : "walk",
    startedAt: value.startedAt,
    targetDurationSeconds: value.targetDurationSeconds,
    status: value.status,
    isPractice: value.isPractice,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  };

  if (typeof value.endedAt === "string") walk.endedAt = value.endedAt;
  if (walk.status !== "active" && typeof value.actualDurationSeconds === "number") {
    const seconds = recordedSeconds({ ...walk, actualDurationSeconds: value.actualDurationSeconds });
    if (seconds !== undefined) walk.actualDurationSeconds = seconds;
  }
  if (isWalkTrigger(value.trigger)) walk.trigger = value.trigger;
  if (typeof value.customTrigger === "string") {
    walk.customTrigger = value.customTrigger;
  }
  if (isStateAfter(value.stateAfter)) walk.stateAfter = value.stateAfter;
  if (isUsefulPause(value.usefulPause)) walk.usefulPause = value.usefulPause;
  if (isUsefulPause(value.choiceRoom)) walk.choiceRoom = value.choiceRoom;
  if (typeof value.note === "string") walk.note = value.note;

  return walk;
}

function parseSettings(value: unknown): UserSettings {
  if (!isRecord(value)) return { ...DEFAULT_SETTINGS };
  return {
    onboardingCompleted: Boolean(value.onboardingCompleted),
    implementationIntention: parseIntention(value.implementationIntention),
    defaultDurationSeconds: isDuration(value.defaultDurationSeconds)
      ? value.defaultDurationSeconds
      : DEFAULT_SETTINGS.defaultDurationSeconds,
    reducedMotion:
      typeof value.reducedMotion === "boolean"
        ? value.reducedMotion
        : undefined,
    installPromptDismissed:
      typeof value.installPromptDismissed === "boolean"
        ? value.installPromptDismissed
        : undefined,
  };
}

/** Validate and migrate raw parsed JSON into AppData */
export function parseAppData(raw: unknown): StorageResult<AppData> {
  if (!isRecord(raw)) {
    return {
      ok: false,
      error: "Stored data was not an object.",
      data: structuredClone(DEFAULT_APP_DATA),
    };
  }

  if (raw.version !== undefined && raw.version !== DATA_VERSION) {
    return {
      ok: false,
      error: "This app can’t read the saved data version.",
      data: structuredClone(DEFAULT_APP_DATA),
    };
  }

  const settings = parseSettings(raw.settings);
  if (!Array.isArray(raw.walks)) {
    return { ok: false, error: "Could not read saved pauses.", data: structuredClone(DEFAULT_APP_DATA) };
  }
  const walks: WalkEvent[] = [];
  const ids = new Set<string>();
  let dropped = 0;

  for (const item of raw.walks) {
    const walk = parseWalkEvent(item);
    if (!walk || ids.has(walk.id)) {
      dropped += 1;
      continue;
    }
    ids.add(walk.id);
    walks.push(walk);
  }

  // Ensure at most one active walk (keep most recent)
  const actives = walks
    .filter((w) => w.status === "active")
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
  if (actives.length > 1) {
    const keepId = actives[0].id;
    for (let i = 0; i < walks.length; i++) {
      if (walks[i].status === "active" && walks[i].id !== keepId) {
        walks[i] = {
          ...walks[i],
          status: "abandoned",
          endedAt: walks[i].endedAt ?? new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      }
    }
  }

  const data: AppData = {
    version: DATA_VERSION,
    settings,
    walks,
  };

  if (dropped > 0) {
    return {
      ok: false,
      error: `Ignored ${dropped} invalid walk record(s).`,
      data,
    };
  }

  return { ok: true, data };
}

export function serializeAppData(data: AppData): string {
  return JSON.stringify(data);
}

// Reading and deleting must still work when storage is full. A write probe
// would fail in that situation and incorrectly hide existing records.
export function loadAppData(): StorageResult<AppData> & { raw?: string | null } {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return {
      ok: false,
      error: "Local storage is unavailable.",
      data: structuredClone(DEFAULT_APP_DATA),
    };
  }
  if (raw === null) return { ok: true, data: structuredClone(DEFAULT_APP_DATA), raw };
  try {
    return { ...parseAppData(JSON.parse(raw)), raw };
  } catch {
    return {
      ok: false,
      error: "Stored data was corrupted and could not be read.",
      data: structuredClone(DEFAULT_APP_DATA),
      raw,
    };
  }
}

export function saveAppData(data: AppData): StorageResult<AppData> {
  try {
    window.localStorage.setItem(STORAGE_KEY, serializeAppData(data));
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      error: "Could not save changes. They may be lost if you close or reload this tab.",
      data,
    };
  }
}

// Earlier builds autosaved reflections in per-tab sessionStorage. Clean up only
// this app’s keys, including abandoned drafts left behind by an older version.
const DRAFT_PREFIX = "walk-instead:reflection-draft:";

export function clearLegacyDrafts(shouldRemove: (id: string) => boolean): boolean {
  try {
    const store = window.sessionStorage;
    for (let i = store.length - 1; i >= 0; i--) {
      const key = store.key(i);
      if (key?.startsWith(DRAFT_PREFIX) && shouldRemove(key.slice(DRAFT_PREFIX.length))) {
        store.removeItem(key);
      }
    }
    return true;
  } catch {
    return false;
  }
}

export function clearAppData(): StorageResult<AppData> {
  const draftsCleared = clearLegacyDrafts(() => true);
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    return {
      ok: false,
      error: "Could not delete saved data. Check your browser’s storage settings and try again.",
      data: loadAppData().data,
    };
  }
  const data = structuredClone(DEFAULT_APP_DATA);
  return draftsCleared
    ? { ok: true, data }
    : { ok: false, error: "Could not clear old reflection drafts. Close this tab to clear them.", data };
}

export function exportAppDataJson(data: AppData): string {
  return JSON.stringify(data, null, 2);
}

export function createId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `walk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

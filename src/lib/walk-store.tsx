"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  DEFAULT_APP_DATA,
  STORAGE_KEY,
  type AppData,
  type StateAfter,
  type UsefulPause,
  type UserSettings,
  type WalkEvent,
  type WalkMode,
  type WalkTrigger,
} from "./types";
import {
  clearAppData,
  clearLegacyDrafts,
  createId,
  exportAppDataJson,
  loadAppData,
  saveAppData,
  type StorageResult,
} from "./storage";
import {
  abandonWalkEvent,
  createWalkEvent,
  endWalkEvent,
  findActiveWalk,
} from "./walk-logic";

type StorageAvailability = "unknown" | "available" | "unavailable";

interface StoreSnapshot {
  hydrated: boolean;
  data: AppData;
  storageError: string | null;
  storageAvailability: StorageAvailability;
}

interface StartOptions {
  isPractice?: boolean;
  mode?: WalkMode;
  fresh?: boolean;
}

interface CheckIn {
  stateAfter?: StateAfter;
  usefulPause?: UsefulPause;
  choiceRoom?: UsefulPause;
  note?: string;
}

interface WalkStoreValue extends StoreSnapshot {
  activeWalk: WalkEvent | undefined;
  updateSettings: (partial: Partial<UserSettings>) => void;
  startWalk: (opts?: StartOptions) => WalkEvent;
  updateWalk: (id: string, patch: Partial<WalkEvent>) => void;
  completeWalkCheckIn: (id: string, payload: CheckIn) => void;
  endActiveWalkForCheckIn: (id: string) => void;
  abandonWalk: (id: string) => void;
  deleteWalk: (id: string) => boolean;
  getWalk: (id: string) => WalkEvent | undefined;
  setWalkTrigger: (
    id: string,
    trigger: WalkTrigger | undefined,
    customTrigger?: string,
  ) => void;
  exportJson: () => string;
  deleteAllData: () => boolean;
  completeOnboarding: () => void;
}

const WalkStoreContext = createContext<WalkStoreValue | null>(null);

const serverSnapshot: StoreSnapshot = {
  hydrated: false,
  data: DEFAULT_APP_DATA,
  storageError: null,
  storageAvailability: "unknown",
};

let snapshot: StoreSnapshot = serverSnapshot;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function setSnapshot(next: StoreSnapshot) {
  snapshot = next;
  emit();
}

// Retain an unsaved session in memory while its on-disk baseline is unchanged.
// A deletion or update from another tab always takes priority over this copy.
let pending: { raw?: string | null } | null = null;

function asSnapshot(result: StorageResult<AppData>): StoreSnapshot {
  return {
    hydrated: true,
    data: result.data,
    storageError: result.ok ? null : result.error,
    storageAvailability: result.ok ? "available" : "unavailable",
  };
}

function refreshFromStorage() {
  const result = loadAppData();
  if (pending && result.raw === pending.raw) return;
  pending = null;
  if (result.ok) {
    const ids = new Set(result.data.walks.map((walk) => walk.id));
    clearLegacyDrafts((id) => !ids.has(id));
  }
  setSnapshot(asSnapshot(result));
}

function onStorage(event: StorageEvent) {
  if (event.key === STORAGE_KEY || event.key === null) refreshFromStorage();
}

function persist(updater: (prev: AppData) => AppData, deletingId?: string) {
  // Storage events can arrive after a user action. Re-read before mutating so
  // an older tab doesn't copy a deleted walk back into history.
  const current = loadAppData();
  const previous = pending && pending.raw === current.raw ? snapshot.data : current.data;
  const next = updater(previous);
  const draftsCleared = deletingId === undefined || clearLegacyDrafts((id) => id === deletingId);
  if (next === current.data && current.ok && draftsCleared) {
    pending = null;
    setSnapshot(asSnapshot(current));
    return true;
  }
  // Preserve unreadable or newer records. The timer still works in memory.
  const result = current.ok
    ? saveAppData(next)
    : { ...current, data: next, error: current.error + " Changes are only in this tab." };
  pending = result.ok ? null : { raw: current.raw };
  if (!result.ok && deletingId !== undefined) {
    result.data = previous;
    result.error = "Could not delete this pause. Check your browser’s storage settings and try again.";
  }
  if (!draftsCleared && result.ok) {
    setSnapshot(asSnapshot({
      ok: false,
      data: next,
      error: "Could not clear an old reflection draft. Close this tab to clear it.",
    }));
    return false;
  }
  setSnapshot(asSnapshot(result));
  return result.ok;
}

function updateRecord(id: string, change: (walk: WalkEvent) => WalkEvent) {
  persist((prev) => {
    const walk = prev.walks.find((item) => item.id === id);
    if (!walk) return prev;
    const updated = change(walk);
    if (updated === walk) return prev;
    return { ...prev, walks: prev.walks.map((item) => item === walk ? updated : item) };
  });
}

function subscribe(listener: () => void) {
  if (!listeners.size) {
    refreshFromStorage();
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", refreshFromStorage);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", refreshFromStorage);
    }
  };
}

function getSnapshot() {
  return snapshot;
}

function getServerSnapshot() {
  return serverSnapshot;
}

export function WalkStoreProvider({ children }: { children: ReactNode }) {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const updateSettings = useCallback((partial: Partial<UserSettings>) => {
    persist((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  }, []);

  const activeWalk = findActiveWalk(snap.data.walks);
  const expectedId = activeWalk?.id;
  const recentStart = useRef<{ id: string; at: number } | null>(null);
  const startWalk = useCallback((opts?: StartOptions) => {
    persist((prev) => {
      const existing = findActiveWalk(prev.walks);
      // A second tap or another tab may already have replaced the session
      // shown by this button. Never abandon the replacement.
      if (existing && (!opts?.fresh || existing.id !== expectedId)) return prev;
      // On Home, "Pause in place" becomes "Start fresh" in the same spot
      // before routing finishes. Guard a second tap after that re-render too.
      const last = recentStart.current;
      if (last && existing?.id === last.id && existing.mode === (opts?.mode ?? "walk")
          && performance.now() - last.at < 500) return prev;
      const walk = createWalkEvent({
        id: createId(),
        mode: opts?.mode,
        targetDurationSeconds: prev.settings.defaultDurationSeconds,
        isPractice: opts?.isPractice,
      });
      recentStart.current = { id: walk.id, at: performance.now() };
      return {
        ...prev,
        walks: [walk, ...prev.walks.map((item) =>
          item === existing ? abandonWalkEvent(item, walk.startedAt) : item,
        )],
      };
    });
    // Either branch above leaves one active record.
    return findActiveWalk(snapshot.data.walks)!;
  }, [expectedId]);

  const updateWalk = useCallback((id: string, patch: Partial<WalkEvent>) => {
    const now = new Date().toISOString();
    updateRecord(id, (walk) => ({ ...walk, ...patch, updatedAt: now }));
  }, []);

  const endActiveWalkForCheckIn = useCallback((id: string) => {
    updateRecord(id, (walk) => walk.status === "active" ? endWalkEvent(walk) : walk);
  }, []);

  const completeWalkCheckIn = useCallback(
    (id: string, payload: CheckIn) => {
      const now = new Date().toISOString();
      updateRecord(id, (walk) => {
        const base = walk.status === "active" ? endWalkEvent(walk, now) : walk;
        return { ...base, ...payload, note: payload.note ?? base.note, updatedAt: now };
      });
    },
    [],
  );

  const abandonWalk = useCallback((id: string) => {
    updateRecord(id, (walk) => walk.status === "active" ? abandonWalkEvent(walk) : walk);
  }, []);

  const deleteWalk = useCallback((id: string) => {
    return persist((prev) => ({
      ...prev,
      walks: prev.walks.filter((w) => w.id !== id),
    }), id);
  }, []);

  const getWalk = useCallback(
    (id: string) => snap.data.walks.find((w) => w.id === id),
    [snap.data.walks],
  );

  const setWalkTrigger = useCallback(
    (id: string, trigger: WalkTrigger | undefined, customTrigger?: string) => {
      updateWalk(id, {
        trigger,
        customTrigger: trigger === "other" ? customTrigger : undefined,
      });
    },
    [updateWalk],
  );

  const exportJson = useCallback(() => {
    refreshFromStorage();
    return exportAppDataJson(snapshot.data);
  }, []);

  const deleteAllData = useCallback(() => {
    const result = clearAppData();
    pending = null;
    setSnapshot(asSnapshot(result));
    return result.ok;
  }, []);

  const completeOnboarding = useCallback(() => {
    updateSettings({ onboardingCompleted: true });
  }, [updateSettings]);

  const value = useMemo<WalkStoreValue>(
    () => ({
      ...snap,
      activeWalk,
      updateSettings,
      startWalk,
      updateWalk,
      completeWalkCheckIn,
      endActiveWalkForCheckIn,
      abandonWalk,
      deleteWalk,
      getWalk,
      setWalkTrigger,
      exportJson,
      deleteAllData,
      completeOnboarding,
    }),
    [
      snap,
      activeWalk,
      updateSettings,
      startWalk,
      updateWalk,
      completeWalkCheckIn,
      endActiveWalkForCheckIn,
      abandonWalk,
      deleteWalk,
      getWalk,
      setWalkTrigger,
      exportJson,
      deleteAllData,
      completeOnboarding,
    ],
  );

  return (
    <WalkStoreContext.Provider value={value}>
      {children}
    </WalkStoreContext.Provider>
  );
}

export function useWalkStore(): WalkStoreValue {
  const ctx = useContext(WalkStoreContext);
  if (!ctx) {
    throw new Error("useWalkStore must be used within WalkStoreProvider");
  }
  return ctx;
}

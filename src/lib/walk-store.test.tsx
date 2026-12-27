// @vitest-environment jsdom

import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadAppData } from "./storage";
import { DEFAULT_APP_DATA, STORAGE_KEY } from "./types";
import { createWalkEvent, endWalkEvent } from "./walk-logic";
import { WalkStoreProvider, useWalkStore } from "./walk-store";

const draft = "walk-instead:reflection-draft:";
const previous = {
  ...createWalkEvent({ id: "old", startedAt: "2020-01-01T00:00:00Z", targetDurationSeconds: 600 }),
  note: "Private",
};
const completed = {
  ...endWalkEvent(previous, "2020-01-01T00:01:00Z"), id: "done", usefulPause: "yes",
};

let root: Root;
let store: ReturnType<typeof useWalkStore>;

function Consumer() {
  const value = useWalkStore();
  useEffect(() => { store = value; }, [value]);
  return null;
}

async function mount() {
  root = createRoot(document.createElement("div"));
  await act(async () => root.render(<WalkStoreProvider><Consumer /></WalkStoreProvider>));
}

beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...DEFAULT_APP_DATA, walks: [previous, completed] }));
  await mount();
});

afterEach(async () => {
  vi.restoreAllMocks();
  await act(async () => root.unmount());
  localStorage.clear();
  sessionStorage.clear();
});

describe("store transitions", () => {
  it("starts fresh in one write, preserves old notes and ignores a repeat tap", () => {
    vi.spyOn(performance, "now").mockReturnValue(1000);
    const write = vi.spyOn(Storage.prototype, "setItem");
    const start = store.startWalk;
    act(() => { start({ fresh: true, mode: "still" }); });
    expect(write).toHaveBeenCalledTimes(1);
    const id = store.activeWalk?.id;
    act(() => { start({ fresh: true, mode: "still" }); });
    act(() => { store.startWalk({ fresh: true, mode: "still" }); });
    expect(write).toHaveBeenCalledTimes(1);
    const walks = loadAppData().data.walks;
    expect(walks).toHaveLength(3);
    expect(walks[0]).toMatchObject({ id, mode: "still", status: "active" });
    expect(walks[1]).toMatchObject({ id: previous.id, status: "abandoned", note: "Private" });
    expect(walks[1].actualDurationSeconds).toBeUndefined();
  });

  it("retains the earlier usefulness question on check-in and honors skipped ratings", () => {
    act(() => {
      store.completeWalkCheckIn("done", { choiceRoom: "no" });
      store.completeWalkCheckIn("old", {});
    });
    expect(store.getWalk("done")).toMatchObject({ choiceRoom: "no", usefulPause: "yes" });
    expect(store.getWalk("old")?.choiceRoom).toBeUndefined();
    expect(store.getWalk("old")?.actualDurationSeconds).toBeUndefined();
  });
});

describe("local deletion", () => {
  it("clears older drafts for a selected entry and for all data after reload, sparing unrelated keys", async () => {
    sessionStorage.setItem(draft + "old", "Draft 1");
    sessionStorage.setItem(draft + "done", "Draft 2");
    sessionStorage.setItem("other", "Keep");
    localStorage.setItem("other", "Keep");
    await act(async () => root.unmount());
    await mount();
    act(() => { expect(store.deleteWalk("old")).toBe(true); });
    expect(sessionStorage.getItem(draft + "old")).toBeNull();
    expect(sessionStorage.getItem(draft + "done")).toBe("Draft 2");
    expect(loadAppData().data.walks.map((item) => item.id)).toEqual(["done"]);
    sessionStorage.setItem(draft + "orphan", "Draft 3");
    act(() => { expect(store.deleteAllData()).toBe(true); });
    expect(sessionStorage.length).toBe(1);
    expect(sessionStorage.getItem("other")).toBe("Keep");
    expect(localStorage.getItem("other")).toBe("Keep");
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("picks up another tab’s deletion before its event arrives and on storage events", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...DEFAULT_APP_DATA, walks: [completed] }));
    act(() => { store.updateSettings({ defaultDurationSeconds: 1200 }); });
    expect(store.getWalk("old")).toBeUndefined();
    expect(loadAppData().data.walks).toHaveLength(1);
    sessionStorage.setItem(draft + "done", "Draft");
    localStorage.removeItem(STORAGE_KEY);
    act(() => { store.updateWalk("done", { note: "A late save" }); });
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    act(() => { window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY })); });
    expect(store.data.walks).toEqual([]);
    expect(sessionStorage.getItem(draft + "done")).toBeNull();
  });
});

describe("storage failures", () => {
  it("keeps a usable timer when loading is blocked, without touching the unknown data", () => {
    const raw = localStorage.getItem(STORAGE_KEY);
    const read = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("Denied");
    });
    act(() => { store.startWalk({ mode: "still" }); });
    const id = store.activeWalk!.id;
    act(() => { store.updateWalk(id, { note: "Only in memory" }); });
    expect(store.activeWalk?.note).toBe("Only in memory");
    expect(store.storageError).toMatch(/only in this tab/i);
    read.mockRestore();
    expect(localStorage.getItem(STORAGE_KEY)).toBe(raw);
  });

  it("keeps a working in-memory pause and warns on write failure without hiding existing data", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("Full"); });
    act(() => { store.startWalk({ fresh: true }); });
    const id = store.activeWalk!.id;
    act(() => { store.updateWalk(id, { note: "Temporary" }); });
    expect(store.storageError).toMatch(/could not save/i);
    expect(store.activeWalk?.note).toBe("Temporary");
    expect(loadAppData().data.walks[0].id).toBe("old");
    act(() => { expect(store.deleteWalk("old")).toBe(false); });
    expect(store.storageError).toMatch(/could not delete/i);
    expect(store.getWalk("old")).toBeDefined();
    act(() => { expect(store.deleteAllData()).toBe(true); });
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it.each(["invalid", '{"version":500,"walks":[]}'])("does not overwrite unreadable data", (raw) => {
    localStorage.setItem(STORAGE_KEY, raw);
    act(() => { store.startWalk(); });
    expect(store.activeWalk).toBeDefined();
    expect(store.storageError).toMatch(/only in this tab/i);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(raw);
  });

  it("reports deletion failures and does not falsely erase the visible history", () => {
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => { throw new Error("Denied"); });
    act(() => { expect(store.deleteAllData()).toBe(false); });
    expect(store.storageError).toMatch(/could not delete/i);
    expect(store.getWalk("old")).toBeDefined();
  });
});

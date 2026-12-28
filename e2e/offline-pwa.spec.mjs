import { test, expect } from "@playwright/test";

// Exercise the real production worker. The ordinary navigation suite blocks it.
test.use({ serviceWorkers: "allow" });

async function openInstalledApp(page) {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Begin walking" })).toBeVisible();
  // A first installation must finish before we can promise offline operation.
  await page.waitForFunction(
    () => Boolean(navigator.serviceWorker?.controller),
    null,
    { timeout: 30000 },
  );
}

test("previously visited core flow remains usable after losing connectivity", async ({ page, context }) => {
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await openInstalledApp(page);
  await page.getByRole("button", { name: "Begin walking" }).click();
  await expect(page).toHaveURL(/\/walk$/);
  await expect(page.getByRole("heading", { name: "The pause has begun." })).toBeVisible();

  // No second visit or time spent waiting for the walk page to be cached.
  await context.setOffline(true);
  const response = await page.reload({ waitUntil: "domcontentloaded" });
  expect(response.fromServiceWorker()).toBe(true);
  await expect(page.getByRole("heading", { name: "The pause has begun." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save a thought" })).toBeVisible();

  await page.getByRole("button", { name: "Save a thought" }).click();
  const thought = page.getByRole("textbox", { name: "What came to mind?" });
  await thought.fill("Saved while offline");
  await page.getByRole("button", { name: "Save and return to my walk" }).click();
  await expect(page.getByRole("button", { name: "Edit saved thought" })).toBeVisible();

  const active = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("walk-instead:v1")).walks.find((walk) => walk.status === "active"),
  );
  expect(active.note).toBe("Saved while offline");

  // Neither post-walk page has been visited. Client navigation and a document
  // reload with this walk's private ID must both work without connectivity.
  await page.getByRole("button", { name: "Finish early" }).click();
  await page.getByRole("button", { name: "Finish now" }).click();
  await expect(page).toHaveURL(`/check-in#id=${active.id}`);
  await page.getByRole("button", { name: "Skip check-in" }).click();
  await expect(page).toHaveURL(`/choice#id=${active.id}`);
  await expect(page.getByRole("button", { name: "Return to my day" })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Return to my day" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("button", { name: "Begin walking" })).toBeVisible();

  const walks = await page.evaluate(() => JSON.parse(localStorage.getItem("walk-instead:v1")).walks);
  expect(walks).toHaveLength(1);
  expect(walks[0]).toMatchObject({ id: active.id, status: "completed", note: active.note });
  expect(walks[0].choiceRoom).toBeUndefined();
  expect(walks[0].stateAfter).toBeUndefined();
  expect(pageErrors).toEqual([]);
});

test("a walk starts offline and reconnecting preserves the draft", async ({ page, context }) => {
  await openInstalledApp(page);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: "Begin walking" }).click();
  await page.getByRole("button", { name: "Save a thought" }).click();
  const thought = page.getByRole("textbox", { name: "What came to mind?" });
  await thought.fill("Draft across reconnection");
  await context.setOffline(false);
  await page.waitForFunction(() => navigator.onLine);
  await expect(thought).toHaveValue("Draft across reconnection");
  await page.getByRole("button", { name: "Save and return to my walk" }).click();
  await page.getByRole("button", { name: "Finish early" }).click();
  await page.getByRole("button", { name: "Finish now" }).click();
  await page.getByRole("button", { name: "Skip check-in" }).click();
  await expect(page).toHaveURL(/\/choice#id=/);
  await page.reload();
  await expect(page.getByRole("button", { name: "Return to my day" })).toBeVisible();

  // Online visits must not put walk-specific URLs in Cache Storage either.
  const keys = await page.evaluate(async () => {
    const requests = await Promise.all((await caches.keys()).map(async (key) =>
      (await caches.open(key)).keys(),
    ));
    return requests.flat().map((request) => request.url);
  });
  expect(keys.some((key) => new URL(key).searchParams.has("id"))).toBe(false);
});

test("offline reflection and history work without caching the session ID", async ({ page, context }) => {
  await openInstalledApp(page);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Pause in place" }).click();
  await page.getByRole("button", { name: "Finish early" }).click();
  await page.getByRole("button", { name: "Finish now" }).click();
  await page.getByRole("button", { name: "Skip check-in" }).click();
  await page.getByRole("button", { name: "Save a thought" }).click();
  await page.getByRole("textbox", { name: "Reflection note" }).fill("Blue mug");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Return to my day" }).click();
  await page.getByRole("link", { name: "History" }).click();
  await page.getByRole("link", { name: /Pause in place/ }).click();
  await expect(page.getByText("Blue mug")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Blue mug")).toBeVisible();
  const id = new URLSearchParams(new URL(page.url()).hash.slice(1)).get("id");
  expect(id).toBeTruthy();
  const keys = await page.evaluate(async () => {
    const requests = await Promise.all((await caches.keys()).map(async key => (await caches.open(key)).keys()));
    return requests.flat().map(request => request.url);
  });
  expect(keys.some(url => url.includes(id))).toBe(false);
});

test("notices are available offline and the worker skips unused starter assets", async ({ page, context }) => {
  await openInstalledApp(page);
  await page.getByRole("link", { name: "Settings" }).click();
  const link = page.getByRole("link", { name: "Third-party licenses" });
  await expect(link).toHaveAttribute("href", "/third-party-notices.txt");
  await context.setOffline(true);
  const cached = await page.evaluate(async () => {
    const keys = await Promise.all((await caches.keys()).map(async key => (await caches.open(key)).keys()));
    return keys.flat().map(request => new URL(request.url).pathname);
  });
  expect(cached).toContain("/third-party-notices.txt");
  for (const file of ["file.svg", "globe.svg", "next.svg", "vercel.svg", "window.svg", "noprecache/walk-worker.js"]) {
    expect(cached).not.toContain("/" + file);
  }
  await link.click();
  await expect(page).toHaveURL(/\/third-party-notices\.txt$/);
  const credits = await page.locator("body").innerText();
  for (const name of ["The Inter Project Authors", "The Fraunces Project Authors", "lucide-react", "core-js 3.38.1"]) {
    expect(credits).toContain(name);
  }
});

test("settings confirms a matching offline worker and legacy cleanup is scoped", async ({ page, context }) => {
  // A non-HTML same-origin page allows seeding synthetic caches before install.
  await page.goto("/third-party-notices.txt");
  await page.evaluate(async () => {
    const samples = [["pages", "/history/old-one"], ["pages", "/help"], ["other", "/history/other"],
      ["pages-rsc", "/choice?id=old-two"], ["pages-rsc-prefetch", "/check-in?id=old-three"]];
    for (const [name, path] of samples) await (await caches.open(name)).put(path, new Response("fake"));
    await new Promise((resolve, reject) => {
      const request = indexedDB.open("workbox-expiration", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("cache-entries", { keyPath: "id" });
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const t = db.transaction("cache-entries", "readwrite");
        for (const [cacheName, id] of samples) {
          t.objectStore("cache-entries").put({ cacheName, id, url: new URL(id, location.href).href });
        }
        t.oncomplete = () => { db.close(); resolve(); };
      };
    });
  });
  // Keep this document alive across activation so an ephemeral WebKit context
  // cannot discard unowned caches between the seeding page and the app.
  await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === "activated");
  const remaining = await page.evaluate(async () => {
    const paths = [];
    for (const name of ["pages", "pages-rsc", "pages-rsc-prefetch", "other"]) {
      for (const req of await (await caches.open(name)).keys()) paths.push(new URL(req.url).pathname);
    }
    const metadata = await new Promise((resolve, reject) => {
      const open = indexedDB.open("workbox-expiration");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const rows = db.transaction("cache-entries").objectStore("cache-entries").getAllKeys();
        rows.onsuccess = () => { db.close(); resolve(rows.result); };
      };
    });
    return [paths.sort(), metadata];
  });
  expect(remaining).toEqual([["/help", "/history/other"], ["/help", "/history/other"]]);
  await openInstalledApp(page);
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByText("Add to home screen", { exact: true }).click();
  await expect(page.getByText(/main screens are ready for offline use/)).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await page.getByText("Add to home screen", { exact: true }).click();
  await expect(page.getByText(/main screens are ready for offline use/)).toBeVisible();
});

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
  await expect(page).toHaveURL(`/check-in?id=${active.id}`);
  await page.getByRole("button", { name: "Skip check-in" }).click();
  await expect(page).toHaveURL(`/choice?id=${active.id}`);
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
  await expect(page).toHaveURL(/\/choice\?id=/);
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
  const id = new URL(page.url()).searchParams.get("id");
  expect(id).toBeTruthy();
  const keys = await page.evaluate(async () => {
    const requests = await Promise.all((await caches.keys()).map(async key => (await caches.open(key)).keys()));
    return requests.flat().map(request => request.url);
  });
  expect(keys.some(url => url.includes(id))).toBe(false);
});

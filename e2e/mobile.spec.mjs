import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });

const tap = (page, name) => page.getByRole("button", { name, exact: true }).tap();

// Simulate returning to the app after time away without waiting on a live timer.
async function returnAfter(page, minutes) {
  await page.goto("/");
  await tap(page, "Begin walking");
  await expect(page.getByRole("heading", { name: "The pause has begun." })).toBeVisible();
  await page.evaluate((elapsed) => {
    const data = JSON.parse(localStorage.getItem("walk-instead:v1"));
    const walk = data.walks[0];
    walk.startedAt = new Date(Date.now() - elapsed * 60000).toISOString();
    walk.note = "Before stepping away";
    localStorage.setItem("walk-instead:v1", JSON.stringify(data));
    sessionStorage.setItem("walk-instead:reflection-draft:" + walk.id, "Old draft");
  }, minutes);
  await page.reload();
}

test("touch: pause in place, rate the choice and reopen its history", async ({ page }) => {
  await page.goto("/");
  await tap(page, "Pause in place");
  await tap(page, "Finish early");
  await expect(page.getByRole("dialog", { name: "Finish this pause?" })).toBeVisible();
  await tap(page, "Finish now");
  await page.getByRole("radio", { name: "Somewhat" }).tap();
  await tap(page, "Continue");
  await tap(page, "Return to my day");
  await page.getByRole("link", { name: "History" }).tap();
  await page.getByRole("link", { name: /Pause in place/ }).tap();
  await expect(page).toHaveURL(/session#id=/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Pause in place" })).toBeVisible();
  await expect(page.getByText("Somewhat", { exact: true })).toBeVisible();
  await expect(page.getByText("Useful pause", { exact: true })).toHaveCount(0);
});

test("touch: start fresh, preserve the stale note and delete its legacy draft", async ({ page }) => {
  await returnAfter(page, 420);
  await tap(page, "Begin a new walk");
  await expect(page.getByRole("heading", { name: "The pause has begun." })).toBeVisible();
  await page.goto("/history");
  await page.getByRole("link", { name: /Unfinished/ }).tap();
  await expect(page.getByText("Unknown", { exact: true })).toBeVisible();
  await expect(page.getByText("Before stepping away")).toBeVisible();
  const draft = "walk-instead:reflection-draft:" + new URLSearchParams(new URL(page.url()).hash.slice(1)).get("id");
  expect(await page.evaluate(key => sessionStorage.getItem(key), draft)).toBe("Old draft");
  await tap(page, "Delete session");
  await tap(page, "Delete");
  await expect(page).toHaveURL(/\/history$/);
  expect(await page.evaluate(key => sessionStorage.getItem(key), draft)).toBeNull();
  await expect(page.getByRole("link", { name: /Unfinished/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Walk · Open/ })).toHaveCount(1);
});

test("touch: an expired timer allows overtime and an unrated finish", async ({ page }) => {
  await returnAfter(page, 12);
  await tap(page, "Keep walking");
  await tap(page, "Finish now");
  await tap(page, "Skip check-in");
  await expect(page.getByRole("heading", { name: "What feels right now?" })).toBeVisible();
  const [walk] = await page.evaluate(() => JSON.parse(localStorage.getItem("walk-instead:v1")).walks);
  expect(walk.actualDurationSeconds).toBeGreaterThanOrEqual(720);
  expect(walk.choiceRoom).toBeUndefined();
});

test("export is readable and Delete all data clears only this app’s records", async ({ page }) => {
  await returnAfter(page, 1);
  await page.goto("/settings");
  await page.evaluate(() => sessionStorage.setItem("unrelated-pref", "preserve"));
  await tap(page, "Export data as JSON");
  const download = page.waitForEvent("download");
  await tap(page, "Download JSON file");
  const file = await download;
  const parts = [];
  for await (const part of await file.createReadStream()) parts.push(part);
  expect(JSON.parse(Buffer.concat(parts).toString()).walks[0].note).toBe("Before stepping away");
  await tap(page, "Delete all data");
  await tap(page, "Delete everything");
  await expect(page).toHaveURL("/");
  await page.reload();
  await expect(page.getByRole("button", { name: "Begin walking" })).toBeVisible();
  expect(await page.evaluate(() => [
    localStorage.getItem("walk-instead:v1"),
    Object.keys(sessionStorage).some(key => key.startsWith("walk-instead:reflection-draft:")),
    sessionStorage.getItem("unrelated-pref"),
  ])).toEqual([null, false, "preserve"]);
});

test("when storage is unavailable the app warns and still permits a pause", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new Error("storage unavailable"); } });
  });
  await page.goto("/");
  await expect(page.getByRole("alert").filter({ hasText: "Local storage is unavailable" })).toBeVisible();
  await tap(page, "Pause in place");
  await tap(page, "Finish early");
  await tap(page, "Finish now");
  await tap(page, "Skip check-in");
  await expect(page.getByRole("button", { name: "Return to my day" })).toBeVisible();
});

test("small phones at double text size keep the main controls on screen horizontally", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Begin walking" })).toBeVisible();
  await page.evaluate(async () => {
    document.documentElement.style.fontSize = "200%";
    await document.fonts.ready;
  });
  const fits = () => page.evaluate(() =>
    document.documentElement.scrollWidth <= document.documentElement.clientWidth,
  );
  expect(await fits()).toBe(true);
  await tap(page, "Begin walking");
  await tap(page, "Save a thought");
  await page.setViewportSize({ width: 568, height: 280 });
  await page.getByRole("textbox").fill("Blue mug");
  expect(await fits()).toBe(true);
  await tap(page, "Save and return to my walk");
  await expect(page.getByRole("button", { name: "Edit saved thought" })).toBeVisible();
});

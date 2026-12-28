import { expect, test } from "@playwright/test";

test("opening a local session announces the destination instead of a missing record", async ({ page }) => {
  const tap = name => page.getByRole("button", { name, exact: true }).click();
  const announcement = page.locator("next-route-announcer").getByRole("alert");
  const check = async (heading, label) => {
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    await expect(announcement).toHaveText(label, { timeout: 4000 });
  };

  await page.goto("/");
  await tap("Pause in place");
  await tap("Finish early");
  await tap("Finish now");
  await check("Did this pause give you more room to choose?", /Optional check-in|Did this pause give you more room to choose/);
  await tap("Skip check-in");
  await check("What feels right now?", /What feels right now/);
  await tap("Save a thought");
  await check("Keep a thought.", /Keep a thought/);
  await tap("Cancel");
  await tap("Return to my day");
  await page.getByRole("link", { name: "History" }).click();
  await page.getByRole("link", { name: /Pause in place/ }).click();
  await check("Pause in place", /Session details|Pause in place/);

  // A genuinely absent record must still show the real error and a way back.
  await page.goto("/session#id=absent");
  await expect(page.getByRole("heading", { name: "Session unavailable" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to history" })).toBeVisible();
});

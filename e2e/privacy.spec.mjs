import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });

test("export can be dismissed without creating a file or changing private data", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Set my intention" }).tap();
  await page.getByRole("combobox").selectOption("other");
  const input = page.getByRole("textbox", { name: "In your own words" });
  await expect(input).toHaveAttribute("autocomplete", "off");
  await expect(input).toHaveAttribute("autocorrect", "off");
  await expect(input).toHaveAttribute("spellcheck", "false");
  await input.fill("opening the blue cupboard");
  await page.getByRole("button", { name: "Save", exact: true }).tap();
  const readData = () => page.evaluate(() => localStorage.getItem("walk-instead:v1"));
  const before = await readData();
  expect(before).toContain("opening the blue cupboard");

  // Count download attempts synchronously, even if the browser would block a file.
  await page.evaluate(() => {
    window.downloadAttempts = 0;
    document.addEventListener("click", (event) => {
      if (event.target.closest("a[download]")) {
        event.preventDefault();
        window.downloadAttempts++;
      }
    }, true);
  });
  const openExport = page.getByRole("button", { name: "Export data as JSON" });
  const dialog = page.getByRole("dialog", { name: "Download your private data?" });
  for (const action of ["Cancel", "Escape"]) {
    await openExport.tap();
    await expect(dialog).toContainText("plain text");
    await expect(dialog).toContainText("can’t restore");
    if (action === "Escape") await page.keyboard.press("Escape");
    else await dialog.getByRole("button", { name: "Cancel" }).tap();
    await expect(dialog).toHaveCount(0);
    expect(await page.evaluate(() => window.downloadAttempts)).toBe(0);
    expect(await readData()).toBe(before);
  }
});

import { test, expect } from "@playwright/test";

test("new session identifiers and thoughts stay out of network requests", async ({ page }) => {
  const traffic = [];
  const issues = [];
  page.on("request", request => {
    traffic.push([request.url().split("#")[0], JSON.stringify(request.headers()), request.postData() ?? ""]);
  });
  page.on("console", message => {
    if (/violat.*security policy|blocked.*security policy/i.test(message.text())) issues.push(message.text());
  });
  const response = await page.goto("/");
  const headers = response.headers();
  expect(headers["referrer-policy"]).toBe("no-referrer");
  expect(headers["permissions-policy"]).toContain("geolocation=()");
  expect(headers["content-security-policy"]).toContain("connect-src 'self'");
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-powered-by"]).toBeUndefined();
  const button = name => page.getByRole("button", { name, exact: true }).click();
  await button("Begin walking");
  await button("Finish early");
  await button("Finish now");
  await button("Skip check-in");
  await button("Save a thought");
  const note = "violetTestNote738";
  await page.getByRole("textbox", { name: "Reflection note" }).fill(note);
  await button("Save");
  await button("Return to my day");
  await page.getByRole("link", { name: "History" }).click();
  await page.getByRole("link", { name: /Walk ·/ }).click();
  await expect(page.getByText(note)).toBeVisible();
  await page.reload();
  await expect(page.getByText(note)).toBeVisible();
  const id = new URLSearchParams(new URL(page.url()).hash.slice(1)).get("id");
  expect(id).toBeTruthy();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "History", exact: true })).toBeVisible();
  await page.goForward();
  await expect(page.getByText(note)).toBeVisible();
  expect(traffic.length).toBeGreaterThan(0);
  for (const entry of traffic) {
    expect(new URL(entry[0]).origin).toBe(new URL(page.url()).origin);
    expect(entry.join(" ")).not.toContain(id);
    expect(entry.join(" ")).not.toContain(note);
  }
  expect(issues).toEqual([]);
  // Only deliberate legacy navigation below includes an ID in the request.
  await page.goto("/history?id=" + encodeURIComponent(id));
  await expect(page.getByText(note)).toBeVisible();
  await page.goto("/history/" + encodeURIComponent(id));
  await expect(page.getByText(note)).toBeVisible();
});

test("a change of session link never carries an unsaved reflection to another pause", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Begin walking" }).click();
  await expect(page).toHaveURL(/\/walk$/);
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("walk-instead:v1"));
    const example = { ...data.walks[0], status: "completed", endedAt: new Date().toISOString() };
    data.walks = [
      { ...example, id: "one", note: "Apple" },
      { ...example, id: "two", note: "Pear" },
    ];
    localStorage.setItem("walk-instead:v1", JSON.stringify(data));
  });
  await page.goto("/reflection#id=one");
  const editor = page.getByRole("textbox", { name: "Reflection note" });
  await expect(editor).toHaveValue("Apple");
  await editor.fill("Private draft");
  await page.evaluate(() => { location.hash = "id=two"; });
  await expect(editor).toHaveValue("Pear");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/choice#id=two$/);
  const notes = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("walk-instead:v1")).walks.map(walk => walk.note),
  );
  expect(notes).toEqual(["Apple", "Pear"]);
});

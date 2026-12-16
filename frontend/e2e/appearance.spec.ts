import { expect, sampleNote, test } from "./fixtures";

test("moves mobile navigation to the left and remembers its position", async ({ page, api }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await api.signIn(page);
  await page.goto("/settings");
  await expect(page.getByRole("radio", { name: "Bottom" })).toBeChecked();
  await page.getByRole("radio", { name: "Left side" }).check();
  await page.getByRole("button", { name: "Close settings" }).click();
  await page.reload();
  const nav = page.getByRole("navigation", { name: "Mobile navigation" });
  await expect(nav).toBeVisible();
  const rail = (await nav.boundingBox())!;
  expect(rail.x).toBe(0);
  expect(rail.height).toBeGreaterThan(rail.width);
  expect((await page.locator("#workspace-content").boundingBox())!.x).toBeGreaterThanOrEqual(rail.width);
  await nav.getByRole("button", { name: "More" }).click();
  await page.getByRole("link", { name: "Folders", exact: true }).click();
  await expect(page).toHaveURL(/\/folders$/);
  await page.setViewportSize({ width: 1200, height: 844 });
  await expect(nav).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/settings");
  await page.getByRole("radio", { name: "Bottom" }).check();
  await page.getByRole("button", { name: "Close settings" }).click();
  await expect(nav).toBeVisible();
  const bar = (await nav.boundingBox())!;
  expect(bar.width).toBe(390);
  expect(bar.y + bar.height).toBeCloseTo(844);
});

test("finds settings and applies a theme in the settings window", async ({ page, api }, testInfo) => {
  await api.signIn(page);
  await page.goto("/settings");
  const dialog = page.getByRole("dialog", { name: "Settings" });
  await dialog.getByRole("radio", { name: "Dark mode" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await testInfo.attach("settings-dark", { body: await page.screenshot(), contentType: "image/png" });
  const search = dialog.getByRole("searchbox", { name: "Search settings" });
  await search.fill("word count");
  const count = dialog.getByRole("switch", { name: "Word count" });
  await count.click();
  await expect(count).not.toBeChecked();
  await search.fill("unmatched setting");
  await expect(dialog.getByRole("status")).toContainText("No settings found");
  await dialog.getByRole("button", { name: "Clear search" }).click();
  for (const name of ["Account", "Sync", "Data"]) {
    await dialog.getByRole("button", { name, exact: true }).click();
    await expect(dialog.getByRole("region", { name, exact: true })).toBeVisible();
  }
  await dialog.getByRole("button", { name: "Close settings" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/settings");
  await expect(dialog.getByRole("radio", { name: "Dark mode" })).toBeChecked();
  await dialog.getByRole("button", { name: "Editor", exact: true }).click();
  await expect(count).not.toBeChecked();
});

test("applies spelling preferences to an open draft and remembers them for existing notes", async ({ page, api }) => {
  api.notes = [sampleNote("Saved note")];
  await api.signIn(page);
  await page.goto("/create");
  const title = page.getByRole("textbox", { name: "Note title" });
  const body = page.getByRole("textbox", { name: "Note content" });
  await expect(body).toHaveAttribute("spellcheck", "true");
  await body.fill("Correct speling here.");
  const underline = body.locator(".note-misspelling");
  await expect(underline).toHaveText("speling");
  await expect(underline).toHaveCSS("text-decoration-style", "wavy");
  await body.fill("Correct spelling here.");
  await expect(underline).toHaveCount(0);
  await body.fill("Correct speling here.");
  await expect(underline).toHaveText("speling");
  await title.fill("An unfinished thought");
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Settings" });
  await expect(dialog.getByRole("heading", { name: "Writer" })).toBeVisible();
  await dialog.getByRole("searchbox", { name: "Search settings" }).fill("spelling");
  const spelling = dialog.getByRole("checkbox", { name: "Check spelling while typing" });
  await expect(spelling).toBeChecked();
  await spelling.uncheck();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/create$/);
  await expect(title).toHaveValue("An unfinished thought");
  await expect(title).toHaveAttribute("spellcheck", "false");
  await expect(body).toHaveAttribute("spellcheck", "false");
  await expect(underline).toHaveCount(0);
  await page.goto("/notes/sample-note");
  await expect(title).toHaveValue("Saved note");
  await expect(title).toHaveAttribute("spellcheck", "false");
  await expect(body).toHaveAttribute("spellcheck", "false");
});

test("honors system theme and reduced motion without widening the sign-in page", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("app:theme", "system"));
  await page.goto("/auth/login");

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(25, 26, 35)");
  const email = page.getByRole("textbox", { name: /email address/i });
  await email.focus();
  await expect(email).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(243, 243, 243)");
});

test("preserves an explicit dark preference when the device is light", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.addInitScript(() => localStorage.setItem("app:theme", "dark"));
  await page.goto("/auth/signup");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

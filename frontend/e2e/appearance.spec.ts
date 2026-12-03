import { expect, test } from "./fixtures";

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

test("returns from account settings to the open draft", async ({ page, api }) => {
  await api.signIn(page);
  await page.goto("/create");
  const title = page.getByRole("textbox", { name: "Note title" });
  await title.fill("An unfinished thought");
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Settings" });
  await expect(dialog.getByRole("heading", { name: "Writer" })).toBeVisible();
  await expect(dialog.getByRole("textbox", { name: "Display name" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/create$/);
  await expect(title).toHaveValue("An unfinished thought");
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

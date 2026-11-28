import { expect, test } from "./fixtures";

test("honors system theme and reduced motion without widening the sign-in page", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("app:theme", "system"));
  await page.goto("/auth/login");

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const email = page.getByRole("textbox", { name: /email address/i });
  await email.focus();
  await expect(email).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("preserves an explicit dark preference when the device is light", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.addInitScript(() => localStorage.setItem("app:theme", "dark"));
  await page.goto("/auth/signup");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

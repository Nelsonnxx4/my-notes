import { expect, test } from "./fixtures";

const email = "writer@example.test";

test("shows one recoverable alert after a Google sign-in error", async ({ page }) => {
  const response = await page.goto("/auth/login?error=google");
  expect(await response?.headerValue("cross-origin-opener-policy")).toBe("same-origin-allow-popups");
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("enter your email for a passcode");
  await page.getByRole("textbox", { name: /email address/i }).fill(email);
  await expect(alert).toHaveCount(0);
});

test("requires sign-in before showing notes and redirects direct passcode visits", async ({ page }) => {
  await page.goto("/notes");
  await expect(page).toHaveURL(/\/auth\/login$/);
  await page.goto("/auth/verify");
  await expect(page).toHaveURL(/\/auth\/login$/);
  await expect(page.getByRole("button", { name: /continue with google/i })).toBeDisabled();
});

test("signs in using a passcode and supports requesting a replacement", async ({ page, api }) => {
  api.resendAfter = 60;
  await page.clock.install();
  await page.goto("/auth/signup");
  await page.getByRole("textbox", { name: /email address/i }).fill(email);
  await page.getByRole("button", { name: /next/i }).click();
  await expect(page).toHaveURL(/\/auth\/verify$/);

  const passcode = page.getByLabel("Six-digit passcode");
  const verify = page.getByRole("button", { name: /verify email/i });
  await expect(verify).toBeDisabled();
  await expect(page.getByRole("button", { name: /resend in/i })).toBeDisabled();
  await passcode.fill("654321");
  await verify.click();
  await expect(page.getByRole("alert")).toContainText("invalid or has expired");
  await expect(passcode).toBeFocused();

  await page.clock.fastForward(60_000);
  await page.getByRole("button", { name: /resend code/i }).click();
  await expect(passcode).toHaveValue("");
  await expect.poll(() => api.codeRequests).toEqual([email, email]);

  await passcode.fill("123456");
  await verify.click();
  await expect(page).toHaveURL(/\/home$/);
  expect(api.verifyRequests).toEqual([{ email, code: "654321" }, { email, code: "123456" }]);
});

test("allows changing the email address without losing it", async ({ page }) => {
  await page.goto("/auth/login");
  await page.getByRole("textbox", { name: /email address/i }).fill(email);
  await page.getByRole("button", { name: /next/i }).click();
  await page.getByRole("link", { name: /change email/i }).click();
  await expect(page).toHaveURL(/\/auth\/login$/);
  await expect(page.getByRole("textbox", { name: /email address/i })).toHaveValue(email);
});

test("keeps the entered address when delivery is unavailable", async ({ page, api }) => {
  api.codeReply = { status: 503, json: { message: "Could not send a passcode. Try again." } };
  await page.goto("/auth/login");
  const address = page.getByRole("textbox", { name: /email address/i });
  await address.fill(email);
  await page.getByRole("button", { name: /next/i }).click();
  await expect(page.getByText("Could not send a passcode. Try again.")).toBeVisible();
  await expect(page).toHaveURL(/\/auth\/login$/);
  await expect(address).toHaveValue(email);
  await expect(page.getByRole("button", { name: /next/i })).toBeEnabled();
});

test("applies the server cooldown after a rate-limited resend", async ({ page, api }) => {
  await page.goto("/auth/login");
  await page.getByRole("textbox", { name: /email address/i }).fill(email);
  await page.getByRole("button", { name: /next/i }).click();
  await expect(page).toHaveURL(/\/auth\/verify$/);

  api.codeReply = {
    status: 429,
    json: { message: "Please wait before resending.", retryAfter: 60 },
  };
  await page.getByRole("button", { name: /resend code/i }).click();
  await expect(page.getByRole("alert")).toContainText("Please wait before resending");
  await expect(page.getByRole("button", { name: /resend in/i })).toBeDisabled();
});

test("returns to login when the notes API reports an expired session", async ({ page, api }) => {
  await api.signIn(page);
  api.sessionAvailable = false;
  await page.goto("/notes");
  await expect(page).toHaveURL(/\/auth\/login$/);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("token"))).toBeNull();
});

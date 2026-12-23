import { expect, googleScriptUrl, test } from "./fixtures";

const email = "writer@example.test";

for (const route of ["login", "signup"]) {
  test(`fits a failed ${route} and its recovery controls on a narrow phone`, async ({ page, api }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    api.codeReply = { status: 503, json: { message: "Email delivery is temporarily unavailable. Please try again in a few minutes." } };
    await page.goto("/auth/" + route);
    const address = page.getByRole("textbox", { name: "Email address" });
    await address.fill(email);
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByRole("alert")).toContainText("Email delivery is temporarily unavailable");
    const close = page.getByRole("button", { name: "Dismiss sign-in error" });
    const bounds = await close.boundingBox();
    expect(bounds!.width).toBeGreaterThanOrEqual(44);
    expect(bounds!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await close.click();
    await expect(address).toBeFocused();
    await expect(address).toHaveValue(email);
  });

  test(`lays out the email-first ${route} screen`, async ({ page }, testInfo) => {
    await page.goto("/auth/" + route);
    const emailField = page.getByRole("textbox", { name: "Email address" });
    const google = page.getByRole("button", { name: "Continue with Google" });
    await expect(emailField).toBeVisible();
    await expect(google).toBeVisible();
    expect((await emailField.boundingBox())!.y).toBeLessThan((await google.boundingBox())!.y);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await testInfo.attach(route, { body: await page.screenshot({ animations: "disabled" }), contentType: "image/png" });
    for (const viewport of [{ width: 1366, height: 600 }, { width: 320, height: 568 }, { width: 390, height: 844 }, { width: 640, height: 360 }]) {
      await page.setViewportSize(viewport);
      await page.evaluate(() => document.fonts.ready);
      const next = await page.getByRole("button", { name: "Next" }).boundingBox();
      await expect.poll(async () => {
        const bounds = await google.boundingBox();
        return bounds && Math.max(Math.abs(bounds.x - next!.x), Math.abs(bounds.width - next!.width));
      }).toBeLessThanOrEqual(1);
      expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
      expect(await page.evaluate(() => document.fonts.check('16px "Inter Variable"'))).toBe(true);
    }
  });
}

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
  await expect(page.getByRole("button", { name: /continue with google/i })).toBeEnabled();
});

test("dismisses a failed login and returns focus to email", async ({ page, api }) => {
  api.codeReply = { status: 500, json: { message: "Internal Server Error" } };
  await page.goto("/auth/login");
  const address = page.getByRole("textbox", { name: "Email address" });
  await address.fill(email);
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("alert")).toContainText("Could not send a passcode");
  await page.getByRole("button", { name: "Dismiss sign-in error" }).click();
  await expect(address).toBeFocused();
  await expect(address).toHaveValue(email);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("welcomes new Google accounts even from login and skips returning accounts on signup", async ({ page, api }) => {
  api.isNewAccount = true;
  await page.goto("/auth/login");
  await page.getByRole("button", { name: "Continue with Google" }).click();
  const dialog = page.getByRole("dialog", { name: "Welcome", exact: true });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Continue" }).click();
  await expect(dialog.getByText("What will you use your notebook for?")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.evaluate(() => localStorage.clear());
  api.isNewAccount = false;
  await page.goto("/auth/signup");
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(dialog).toHaveCount(0);
});

test("enables Google after initialization and signs in on the first click", async ({ page }) => {
  let releaseScript!: () => void;
  const gate = new Promise<void>(resolve => { releaseScript = resolve; });
  await page.route(googleScriptUrl, async route => { await gate; await route.fallback(); });
  await page.goto("/auth/login", { waitUntil: "domcontentloaded" });
  const google = page.getByRole("button", { name: "Continue with Google" });
  try {
    await expect(google).toBeDisabled();
    await expect(page.getByRole("button", { name: "Next" })).toBeEnabled();
  } finally {
    releaseScript();
  }
  await expect(google).toBeEnabled();
  await google.click();
  await expect(page).toHaveURL(/\/home$/);
  await page.reload();
  await expect(page.getByRole("button", { name: "Nelson, Account menu" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Nelson/ })).toBeVisible();
});

test("can retry a failed Google script without losing the email draft", async ({ page }) => {
  await page.route(googleScriptUrl, route => route.abort(), { times: 1 });
  await page.goto("/auth/signup");
  await expect(page.getByText("Google sign-in couldn’t load.", { exact: false })).toBeVisible();
  const address = page.getByRole("textbox", { name: "Email address" });
  await address.fill(email);
  await expect(page.getByRole("button", { name: "Next" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeDisabled();
  await page.getByRole("button", { name: "Retry Google sign-in" }).click();
  await expect(address).toHaveValue(email);
  const google = page.getByRole("button", { name: "Continue with Google" });
  await expect(google).toBeEnabled();
  await google.click();
  await expect(page).toHaveURL(/\/home$/);
});

test("edits a display name in Account settings and keeps it after refresh", async ({ page, api }) => {
  await api.signIn(page);
  await page.route("**/api/auth/me", async route => {
    if (route.request().method() !== "PATCH") return route.fallback();
    expect(route.request().postDataJSON()).toEqual({ name: "Nelson" });
    await route.fulfill({ json: { id: "browser-user", email, name: "Nelson" } });
  });
  await page.goto("/settings");
  await page.getByRole("button", { name: "Account", exact: true }).click();
  await page.getByLabel("Display name", { exact: true }).fill("Nelson");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Display name saved.")).toBeVisible();
  await page.goto("/home");
  await expect(page.getByRole("heading", { name: /Nelson/ })).toBeVisible();
});

test("signs in using a passcode and supports requesting a replacement", async ({ page, api }) => {
  api.isNewAccount = true;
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
  const welcome = page.getByRole("dialog", { name: "Welcome", exact: true });
  await expect(welcome).toBeVisible();
  await welcome.getByRole("button", { name: "Skip" }).click();
  await page.reload();
  await expect(welcome).toHaveCount(0);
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

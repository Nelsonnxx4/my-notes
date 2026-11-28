import { type Page } from "@playwright/test";
import { expect, sampleNote, test } from "./fixtures";

const noteTitle = (page: Page) =>
  page.getByRole("textbox", { name: /note title/i }).or(page.getByPlaceholder(/untitled note/i));

test("creates, opens, and deletes a note from the notes list", async ({ page, api }) => {
  await api.signIn(page);
  await page.goto("/notes");
  await expect(page.getByRole("heading", { name: "All Notes" })).toBeVisible();
  await expect(page.getByText("No notes yet")).toBeVisible();
  await page.getByRole("button", { name: /new note/i }).click();

  await noteTitle(page).fill("A fresh draft");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/notes\/created-1$/);
  await expect(noteTitle(page)).toHaveValue("A fresh draft");

  await page.goto("/notes");
  await page.getByRole("link", { name: "A fresh draft" }).click();
  await expect(noteTitle(page)).toHaveValue("A fresh draft");

  await page.goto("/notes");
  await page.getByRole("button", { name: /note options/i }).click();
  await page.getByRole("menuitem", { name: "Delete", exact: true }).click();
  await expect(page.getByText("No notes yet")).toBeVisible();
});

test("persists an edit made offline and syncs it on reconnect", async ({ page, context, api }) => {
  api.notes = [sampleNote("Offline workshop")];
  await api.signIn(page);
  await page.goto("/notes/sample-note");
  const title = noteTitle(page);
  await expect(title).toHaveValue("Offline workshop");

  await context.setOffline(true);
  try {
    await title.fill("Updated without a connection");
    await expect(page.getByRole("status").filter({ hasText: "Saved on this device" })).toBeVisible();
    expect(api.patches).toEqual([]);
  } finally {
    await context.setOffline(false);
  }

  await expect.poll(() => api.patches).toEqual([
    { id: "sample-note", changes: expect.objectContaining({ title: "Updated without a connection" }) },
  ]);
  await expect(page.getByText("Saved", { exact: true }).filter({ visible: true })).toBeVisible();
  await page.reload();
  await expect(title).toHaveValue("Updated without a connection");
});

test("keeps a newer draft while an earlier save is in flight", async ({ page, context, api }) => {
  api.notes = [sampleNote("Meeting notes")];
  await api.signIn(page);
  await page.goto("/notes/sample-note");
  const title = noteTitle(page);
  await expect(title).toHaveValue("Meeting notes");

  await context.setOffline(true);
  const releasePatch = api.pauseNextPatch();
  try {
    await title.fill("Revision to send");
    await expect(page.getByRole("status").filter({ hasText: "Saved on this device" })).toBeVisible();
    await context.setOffline(false);
    await expect.poll(() => api.patches.at(-1)?.changes.title).toBe("Revision to send");

    await page.evaluate(() => {
      window.addEventListener("notlify:offline-queue-changed", () => {
        document.documentElement.dataset.queuedNewRevision = "true";
      }, { once: true });
    });
    await title.fill("Latest revision");
    await expect(page.locator("html")).toHaveAttribute("data-queued-new-revision", "true");
    expect(api.patches.at(-1)?.changes.title).toBe("Revision to send");
  } finally {
    releasePatch();
    await context.setOffline(false);
  }

  await expect.poll(() => api.notes[0]?.title).toBe("Latest revision");
  await page.reload();
  await expect(title).toHaveValue("Latest revision");
});

test("opens and dismisses the command palette with keyboard focus returned", async ({ page, api }) => {
  await api.signIn(page);
  api.notes = [sampleNote("Workshop notes")];
  await page.goto("/notes");

  const trigger = page.getByRole("button", { name: /^(commands|open command palette)/i });
  const palette = page.getByRole("dialog", { name: /command palette/i });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(palette).toBeVisible();
  await expect(palette.getByRole("combobox", { name: /search commands and notes/i })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(palette).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("shows additional destinations in mobile navigation", async ({ page, api }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-webkit", "Uses mobile navigation");
  await api.signIn(page);
  await page.goto("/notes");

  await page.getByRole("button", { name: "More", exact: true }).click();
  const menu = page.getByRole("dialog", { name: "More", exact: true });
  for (const destination of ["Folders", "Tags", "Archive", "Settings"]) {
    await expect(menu.getByRole("link", { name: destination, exact: true })).toBeVisible();
  }
  await menu.getByRole("link", { name: "Folders", exact: true }).click();
  await expect(page).toHaveURL(/\/folders$/);
  await expect(menu).toBeHidden();
});

test("keeps the active editor mounted when desktop switches to mobile", async ({ page, context, api }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium", "Resizes desktop Chromium across the workspace breakpoint");
  api.notes = [sampleNote("Responsive draft")];
  await api.signIn(page);
  await page.setViewportSize({ width: 1101, height: 800 });
  await page.goto("/notes/sample-note");
  const editor = page.getByRole("textbox", { name: "Note content" });
  await expect(editor).toBeVisible();
  await context.setOffline(true);
  await editor.fill("Keep this text through the layout change.");
  await expect(page.getByRole("status").filter({ hasText: "Saved on this device" })).toBeVisible();
  await editor.evaluate((element) => element.setAttribute("data-test-mounted", "original"));
  await page.setViewportSize({ width: 1100, height: 800 });
  await expect(editor).toHaveAttribute("data-test-mounted", "original");
  await page.setViewportSize({ width: 320, height: 720 });
  await expect(editor).toContainText("Keep this text through the layout change.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.setViewportSize({ width: 1101, height: 800 });
  await expect(editor).toHaveAttribute("data-test-mounted", "original");
});

import { expect, sampleNote, test } from "./fixtures";

test("expands saved drafts and removes only the confirmed draft", async ({ page, api, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
  await api.signIn(page);
  await page.goto("/home");
  await page.evaluate(() => {
    for (let i = 1; i <= 4; i++) {
      localStorage.setItem("notlify:editor-draft:browser-user:" + i, JSON.stringify({
        kind: "note", title: "Idea " + i, content: "", font: "inter", folderId: null, tagIds: [],
        ...(i > 1 && { savedAt: i }),
      }));
    }
  });
  await page.reload();
  const drafts = page.getByRole("region", { name: "Drafts" });
  await expect(drafts.getByRole("link").first()).toContainText("Idea 4");
  await expect(drafts.getByRole("link")).toHaveCount(3);
  await drafts.getByRole("button", { name: "Show all 4 drafts" }).click();
  const remove = drafts.getByRole("button", { name: "Discard Idea 1" });
  await remove.click();
  const dialog = page.getByRole("dialog", { name: "Discard draft?" });
  if (isMobile) {
    const keep = dialog.getByRole("button", { name: "Keep draft" });
    const discard = dialog.getByRole("button", { name: "Discard draft", exact: true });
    await expect(discard).toBeInViewport({ ratio: 1 });
    const keepBox = (await keep.boundingBox())!;
    const discardBox = (await discard.boundingBox())!;
    expect(discardBox.y).toBeGreaterThanOrEqual(keepBox.y + keepBox.height);
  }
  await dialog.getByRole("button", { name: "Keep draft" }).click();
  await remove.click();
  await dialog.getByRole("button", { name: "Discard draft", exact: true }).click();
  await page.reload();
  await expect(drafts.getByRole("link")).toHaveCount(3);
  await expect(remove).toHaveCount(0);
  await expect(drafts.getByRole("button", { name: /Show all/ })).toHaveCount(0);
  await drafts.getByRole("button", { name: "Discard Idea 4" }).click();
  await page.evaluate(() => {
    const key = "notlify:editor-draft:browser-user:4";
    const original = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(key, JSON.stringify({ ...original, title: "Updated idea" }));
  });
  await dialog.getByRole("button", { name: "Discard draft", exact: true }).click();
  await expect(drafts.getByRole("alert")).toContainText("changed in another tab");
  await expect(drafts.getByRole("link", { name: /Updated idea/ })).toBeVisible();
});

test("keeps, saves and resumes a new note across navigation and reload", async ({
  page,
  api,
}) => {
  await api.signIn(page);
  await page.goto("/home");
  await page.getByRole("button", { name: "Create a note" }).click();
  const title = page.getByRole("textbox", { name: "Note title" });
  await title.fill("Studio ideas");
  await page
    .getByRole("textbox", { name: "Note content" })
    .fill("Check the window light.");
  await page
    .getByRole("combobox", { name: "Note font" })
    .selectOption("georgia");
  await page.goBack();
  const dialog = page.getByRole("dialog", {
    name: "Save a draft before leaving?",
  });
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await expect(title).toHaveValue("Studio ideas");
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await dialog.getByRole("button", { name: "Save draft and leave" }).click();
  await expect(page).toHaveURL(/\/home$/);
  expect(api.notes).toHaveLength(0);
  await page.reload();
  await page.getByRole("link", { name: /Studio ideas.*Resume/ }).click();
  await expect(title).toHaveValue("Studio ideas");
  await expect(
    page.getByRole("textbox", { name: "Note content" }),
  ).toContainText("Check the window light.");
  await expect(page.getByRole("combobox", { name: "Note font" })).toHaveValue(
    "georgia",
  );
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/notes\/created-/);
  await page.goto("/home");
  await expect(page.getByRole("region", { name: "Drafts" })).toHaveCount(0);
  expect(api.notes).toHaveLength(1);
});

test("restores an editable sketch and discards it only when chosen", async ({
  page,
  api,
}) => {
  await api.signIn(page);
  await page.goto("/sketch");
  await page.getByLabel("Sketch title").fill("Courtyard");
  const canvas = page.getByLabel("Sketch canvas");
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + 75, box.y + 55, { steps: 4 });
  await page.mouse.up();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Save draft and leave" }).click();
  await expect(page).toHaveURL(/\/notes$/);
  await expect(page.getByRole("searchbox", { name: "Search notes" })).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel("Sketch title")).toHaveValue("Courtyard");
  await page.getByRole("button", { name: "Undo stroke" }).click();
  await expect(page.getByRole("button", { name: "Redo stroke" })).toBeEnabled();
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await page.getByRole("button", { name: "Discard draft" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole("link", { name: "Welcome tour" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Drafts" })).toHaveCount(0);
  expect(api.notes).toHaveLength(0);
});

test("holds navigation when saving a draft fails", async ({ page, api }) => {
  await api.signIn(page);
  await page.goto("/create");
  await page.getByLabel("Note title").fill("Still here");
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("notlify:editor-draft:"))
        throw new DOMException("Storage full", "QuotaExceededError");
      original.call(this, key, value);
    };
  });
  const done = page.getByRole("button", { name: "Done", exact: true });
  if (await done.isVisible()) await done.click();
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await page.getByRole("button", { name: "Save draft and leave" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Couldn’t update the draft",
  );
  await page.getByRole("button", { name: "Keep editing" }).click();
  await expect(page.getByLabel("Note title")).toHaveValue("Still here");
});

test("keeps offline edits with the existing note when leaving", async ({
  page,
  api,
  context,
}) => {
  api.notes = [sampleNote("Sketchbook")];
  await api.signIn(page);
  await page.goto("/home");
  await page.getByRole("button", { name: "Resume note" }).click();
  const body = page.getByRole("textbox", { name: "Note content" });
  await expect(body).toBeVisible();
  await context.setOffline(true);
  try {
    await body.fill("Ink studies");
    await expect(
      page.getByRole("status").filter({ hasText: "Saved on this device" }),
    ).toBeVisible();
    const done = page.getByRole("button", { name: "Done", exact: true });
    if (await done.isVisible()) await done.click();
    await page.getByRole("link", { name: "Home", exact: true }).click();
    await page.getByRole("button", { name: "Save and leave" }).click();
    await expect(page).toHaveURL(/\/home$/);
  } finally {
    await context.setOffline(false);
  }
  await expect.poll(() => api.notes[0].content).toContain("Ink studies");
});

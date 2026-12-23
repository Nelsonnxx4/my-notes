import { type Page } from "@playwright/test";
import { expect, sampleNote, test } from "./fixtures";

const noteTitle = (page: Page) =>
  page.getByRole("textbox", { name: /note title/i }).or(page.getByPlaceholder(/untitled note/i));

test("reveals mobile formatting while writing and returns to reading", async ({ page, api }) => {
  await api.signIn(page);
  api.notes = [sampleNote("Writing on a phone")];
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/notes/sample-note");
  const bold = page.getByRole("button", { name: "Bold", exact: true });
  await expect(page.getByRole("button", { name: "Format", exact: true })).toBeVisible();
  await expect(bold).toBeHidden();
  await page.getByRole("textbox", { name: "Note content" }).click();
  await expect(bold).toBeHidden();
  await page.getByRole("button", { name: "Format", exact: true }).click();
  await expect(bold).toBeVisible();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(bold).toBeHidden();
});

test("shows a notes skeleton until data arrives and gives the filter mouse feedback", async ({ page, api }, testInfo) => {
  await api.signIn(page);
  api.notes = [sampleNote("Field journal")];
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/notes", async route => { await gate; await route.fallback(); });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/notes", { waitUntil: "domcontentloaded" });
  const skeleton = page.getByRole("status", { name: "Loading notes", exact: true });
  try {
    await expect(skeleton).toBeVisible();
    await expect(skeleton.locator("[aria-hidden=true]")).toHaveCSS("animation-name", "none");
    await expect(page.getByText("No notes yet")).toHaveCount(0);
  } finally {
    release();
  }
  await expect(page.getByRole("link", { name: "Field journal" })).toBeVisible();
  await expect(skeleton).toHaveCount(0);
  if (testInfo.project.name === "desktop-chromium") {
    const filter = page.getByRole("button", { name: "Filter notes" });
    const border = await filter.evaluate(el => getComputedStyle(el).borderColor);
    await filter.hover();
    await expect(filter).toHaveCSS("cursor", "pointer");
    await expect(filter).toHaveCSS("outline-style", "none");
    await expect(filter).toHaveCSS("border-color", border);
    await page.getByRole("searchbox", { name: "Search notes" }).focus();
    await page.keyboard.press("Tab");
    await expect(filter).toBeFocused();
    await expect(filter).toHaveCSS("outline-style", "solid");
  }
});

test("fits the empty editor and sidebar in the viewport", async ({ page, api }, testInfo) => {
  await api.signIn(page);
  const desktop = testInfo.project.name === "desktop-chromium";
  await page.setViewportSize(desktop ? { width: 1280, height: 600 } : { width: 375, height: 667 });
  await page.goto("/create");
  await expect(page.getByRole("textbox", { name: "Note content" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(1);
  if (!desktop) {
    await page.setViewportSize({ width: 320, height: 568 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(1);
  }
  if (desktop) {
    const nav = page.getByRole("navigation", { name: "Main navigation" });
    expect(await nav.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  }
});

test("opens the account card and follows its settings link", async ({ page, api }, testInfo) => {
  await api.signIn(page);
  await page.goto("/home");
  await page.getByRole("button", { name: "Account menu" }).click();
  await expect(page.getByRole("region", { name: "Account" }).getByText("Writer", { exact: true })).toBeVisible();
  await testInfo.attach("account-card", { body: await page.screenshot(), contentType: "image/png" });
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await expect(page).toHaveURL(/\/settings$/);
});

test("makes room for typing on mobile in new and saved notes", async ({ page, api }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  api.notes = [sampleNote("Existing note")];
  await api.signIn(page);
  for (const path of ["/create", "/notes/sample-note"]) {
    await page.goto(path);
    const nav = page.getByRole("navigation", { name: "Mobile navigation", includeHidden: true });
    await expect(nav).toBeVisible();
    await noteTitle(page).click();
    await expect(nav).toBeHidden();
    const body = page.getByRole("textbox", { name: "Note content" });
    await body.fill("Keep writing");
    await expect(nav).toBeHidden();
    const format = page.getByRole("button", { name: "Format", exact: true });
    await expect(format).toHaveAttribute("aria-expanded", "false");
    await format.click();
    await page.getByRole("button", { name: "Bold", exact: true }).click();
    await expect(nav).toBeHidden();
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await expect(nav).toBeVisible();
    await expect(body).toHaveText("Keep writing");
  }
});

test("saves a font with one note and preserves offline font changes", async ({ page, api, context }, testInfo) => {
  api.notes = [sampleNote("Another note")];
  await api.signIn(page);
  await page.goto("/create");
  const picker = page.getByRole("combobox", { name: "Note font" });
  await expect(picker.locator("option")).toHaveCount(8);
  await picker.selectOption("spaceMono");
  await noteTitle(page).fill("Font study");
  const body = page.getByRole("textbox", { name: "Note content" });
  await body.fill("Keep this paragraph.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/notes\/created-2$/);
  await expect(picker).toHaveValue("spaceMono");
  await expect(body).toHaveCSS("font-family", /Space Mono/);
  await testInfo.attach("note-editor", { body: await page.screenshot({ animations: "disabled" }), contentType: "image/png" });
  await context.setOffline(true);
  try {
    await picker.selectOption("mono");
    await expect(page.getByRole("status").filter({ hasText: "Saved on this device" })).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
  await expect.poll(() => api.notes[1].content).toContain('data-note-font="mono"');
  await page.reload();
  await expect(picker).toHaveValue("mono");
  await expect(body).toHaveText("Keep this paragraph.");
  await page.goto("/notes/sample-note");
  await expect(picker).toHaveValue("inter");
});

test("shows readable excerpts and checklist states in the notes grid", async ({ page, api }, testInfo) => {
  api.notes = [
    { ...sampleNote("Studio visit", "<p>Light &amp; colour in the print studio.</p>"), tags: [{ id: 1, name: "Design" }] },
    sampleNote("Before the review", '<ul data-type="taskList"><li><input type="checkbox" checked><p>Gather references</p></li><li><input type="checkbox"><p>Share sketches</p></li></ul>', "review"),
  ];
  await api.signIn(page);
  await page.goto("/notes");
  await expect(page.getByText("Light & colour in the print studio.")).toBeVisible();
  await expect(page.getByText("#Design")).toBeVisible();
  await expect(page.getByText("Gather references")).toHaveCSS("text-decoration-line", "line-through");
  await expect(page.getByText("Share sketches")).toHaveCSS("text-decoration-line", "none");
  const sidebar = page.getByRole("navigation", { name: "Main navigation" });
  if (await sidebar.isVisible()) {
    await expect(sidebar.getByRole("link", { name: "All notes" })).toHaveCSS("box-shadow", "none");
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await testInfo.attach("notes-grid", { body: await page.screenshot({ animations: "disabled" }), contentType: "image/png" });
});

test("resumes the featured note from the home workspace", async ({ page, api }, testInfo) => {
  api.notes = [
    sampleNote("Sketchbook for a quieter interface", "<p>Notes from the first design review.</p>"),
    sampleNote("Reading list", "<p>Books to come back to this winter.</p>", "reading-list"),
  ];
  await api.signIn(page);
  await page.goto("/home");
  const resume = page.getByRole("link", { name: "Resume note" });
  await expect(resume).toBeVisible();
  await expect(resume).toHaveCSS("color", "rgb(25, 26, 35)");
  const density = page.getByRole("group", { name: "Note grid density" });
  if (await density.isVisible()) {
    const compact = density.getByRole("button", { name: "Compact grid" });
    await compact.focus();
    await page.keyboard.press("Enter");
    await expect(compact).toHaveAttribute("aria-pressed", "true");
    await density.getByRole("button", { name: "Comfortable grid" }).click();
    await expect(compact).toHaveAttribute("aria-pressed", "false");
  }
  await expect(page.getByRole("heading", { name: /^Recent / })).toHaveText(["Recent notes", "Recent folders"]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await testInfo.attach("home", { body: await page.screenshot({ animations: "disabled" }), contentType: "image/png" });
  await resume.focus();
  await page.keyboard.press("Enter");
  await expect(noteTitle(page)).toHaveValue("Sketchbook for a quieter interface");
});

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

  const trigger = page.getByRole("button", { name: /^search (?:ctrl|⌘) k$|^open command palette$/i });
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

  const navbar = page.getByRole("navigation", { name: "Mobile navigation" });
  await expect(navbar).toHaveText("");
  for (const name of ["Home", "Notes", "Create", "Favourites"]) {
    await expect(navbar.getByRole("link", { name, exact: true })).toBeVisible();
  }
  await navbar.getByRole("button", { name: "More", exact: true }).click();
  const menu = page.getByRole("dialog", { name: "More", exact: true });
  for (const destination of ["Folders", "Tags", "Archive", "Templates", "Sketch", "Tasks"]) {
    await expect(menu.getByRole("link", { name: destination, exact: true })).toBeVisible();
  }
  await expect(menu.getByRole("link", { name: "Settings" })).toHaveCount(0);
  await menu.getByRole("link", { name: "Folders", exact: true }).click();
  await expect(page).toHaveURL(/\/folders$/);
  await expect(menu).toBeHidden();
});

test("searches and filters the note library at 320 pixels", async ({ page, api }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await api.signIn(page);
  api.notes = [
    { ...sampleNote("Field notebook", "<p>Workshop notes</p>", "field"), isPinned: true },
    sampleNote("Reading list", "<p>Books for later</p>", "reading"),
  ];
  await page.goto("/notes");

  const search = page.getByRole("searchbox", { name: "Search notes" });
  await expect(page.getByRole("link", { name: "Reading list" })).toBeVisible();
  await search.fill("Field");
  await expect(page.getByRole("link", { name: "Reading list" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Field notebook" })).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(page.getByRole("link", { name: "Reading list" })).toBeVisible();

  await page.getByRole("button", { name: "Filter notes" }).click();
  const filterPanel = page.getByRole("dialog", { name: "Filter notes" });
  await expect(filterPanel).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await page.getByRole("checkbox", { name: "Pinned" }).check();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("link", { name: "Reading list" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Field notebook" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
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

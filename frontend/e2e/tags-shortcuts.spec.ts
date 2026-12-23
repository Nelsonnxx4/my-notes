import { expect, sampleNote, test } from "./fixtures";

test("favorites, archives, restores, and unfavorites a note", async ({
  page,
  api,
}) => {
  api.notes = [sampleNote("Interview notes")];
  await api.signIn(page);
  const note = page.getByRole("link", { name: "Interview notes", exact: true });
  async function choose(action: string) {
    await page.getByRole("button", { name: "Note options" }).click();
    await page.getByRole("menuitem", { name: action, exact: true }).click();
  }
  await page.goto("/notes");
  await choose("Favorite");
  await expect.poll(() => api.notes[0].isFavorite).toBe(true);
  await page.goto("/favorites");
  await expect(note).toBeVisible();
  await choose("Archive");
  await expect(note).toHaveCount(0);
  await page.goto("/archive");
  await choose("Unarchive");
  await expect(note).toHaveCount(0);
  await page.goto("/favorites");
  await choose("Unfavorite");
  await expect(note).toHaveCount(0);
});

test("opens a folder, saves into it, and signs out from the avatar", async ({
  page,
  api,
}) => {
  const folder = { id: "studio", name: "Studio", noteCount: 1 };
  api.notes = [
    { ...sampleNote("Studio draft"), folderId: folder.id },
    sampleNote("Elsewhere", "", "two"),
  ];
  await page.route("**/api/folders", (route) =>
    route.fulfill({ json: [folder] }),
  );
  await api.signIn(page);
  await page.goto("/folders");
  await page.getByRole("link", { name: /Studio/ }).click();
  await expect(
    page.getByRole("heading", { name: "Studio", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Studio draft" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Elsewhere" })).toHaveCount(0);
  await page.getByRole("button", { name: "New note", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Studio", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Note title" })
    .fill("Filed on creation");
  await page.keyboard.press("Control+Enter");
  await page.waitForURL("**/notes/created-*");
  expect(api.notes[2].folderId).toBe(folder.id);
  await expect(page.getByRole("button", { name: "Pin note" })).toBeVisible();
  await page.getByRole("button", { name: /Account menu/ }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/auth\/login/);
  await page.goto("/notes");
  await expect(page).toHaveURL(/\/auth\/login/);
});

test("creates tags while writing, changes them offline, and filters saved notes", async ({
  page,
  api,
  context,
}) => {
  api.tags = [{ id: 1, name: "Research" }];
  api.notes = [sampleNote("Untagged note")];
  await api.signIn(page);
  await page.goto("/create");
  const title = page.getByRole("textbox", { name: "Note title" });
  await title.fill("Print experiments");
  const picker = page.getByRole("dialog", { name: "Note tags" });
  const input = picker.getByRole("textbox", { name: "Find or create a tag" });
  const open = page.getByRole("button", { name: "Add tag", exact: true });
  await open.click();
  await expect(input).toBeFocused();
  await input.fill("Studio");
  await input.press("Enter");
  await expect(picker.getByRole("status")).toHaveText("1 selected");
  await picker.getByRole("button", { name: "Research" }).click();
  await picker.getByRole("button", { name: "Done" }).click();
  // The creation response already contains the note, even if connectivity drops
  // before the editor opens.
  await page.route("**/api/notes/created-*", route =>
    route.request().method() === "GET" ? route.abort() : route.fallback(),
  );
  await title.focus();
  await page.keyboard.press("Control+Enter");
  await page.waitForURL("**/notes/created-*");
  await expect(
    page.getByRole("button", { name: "Remove tag Studio" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Remove tag Research" }),
  ).toBeVisible();
  await context.setOffline(true);
  try {
    await page.getByRole("button", { name: "Remove tag Research" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Saved on this device" }),
    ).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
  await expect
    .poll(() => api.notes[1].tags.map((t) => t.name))
    .toEqual(["Studio"]);
  await page.unroute("**/api/notes/created-*");
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Remove tag Studio" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Remove tag Research" }),
  ).toHaveCount(0);
  await page.goto("/tags");
  await page.getByRole("button", { name: /^Studio/ }).click();
  await expect(
    page.getByRole("link", { name: "Print experiments" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Untagged note" })).toHaveCount(
    0,
  );
});

test("opens help from the avatar and uses the documented workspace shortcuts", async ({
  page,
  api,
}) => {
  await api.signIn(page);
  await page.goto("/home");
  await expect(
    page.getByRole("link", { name: "Settings", exact: true }),
  ).toHaveCount(0);
  const account = page.getByRole("button", { name: /Account menu/ });
  await account.click();
  await page.getByRole("button", { name: "Help", exact: true }).click();
  const help = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await expect(help).toBeVisible();
  await page.keyboard.press("Alt+Shift+KeyN");
  await expect(page).toHaveURL(/\/home$/);
  await page.keyboard.press("Escape");
  await expect(account).toBeFocused();
  await page.keyboard.press("Control+/");
  await expect(help).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Alt+Shift+KeyN");
  await expect(page).toHaveURL(/\/create$/);
  await page.getByRole("textbox", { name: "Note title" }).fill("Keep writing");
  await page.keyboard.press("Alt+Shift+KeyL");
  await expect(page).toHaveURL(/\/create$/);
  await page.keyboard.press("Control+k");
  const search = page.getByRole("combobox", {
    name: /search commands and notes/i,
  });
  await search.fill("settings");
  await expect(
    page.getByRole("dialog", { name: "Command palette" }).getByRole("option"),
  ).toHaveCount(0);
  await search.fill("templates");
  await search.press("Enter");
  await page.getByRole("button", { name: "Save draft and leave" }).click();
  await expect(page).toHaveURL(/\/templates$/);
  await expect(page.getByRole("heading", { name: "Templates", exact: true })).toBeVisible();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.keyboard.press("Alt+Shift+KeyL");
  await expect(page).toHaveURL(/\/notes$/);
  await expect(page).toHaveTitle("All notes · Not-lify");
});

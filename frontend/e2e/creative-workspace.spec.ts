import { expect, test, sampleNote } from "./fixtures";

test("browses templates and starts editable notes from either picker", async ({
  page,
  api,
}) => {
  await api.signIn(page);
  await page.goto("/templates");
  await expect(page.getByRole("article")).toHaveCount(15);
  await page.getByRole("button", { name: "Work", exact: true }).click();
  await expect(page.getByRole("article")).toHaveCount(5);
  await page.getByRole("button", { name: "Select template" }).first().click();
  const modal = page.getByRole("dialog", { name: "Select template" });
  await modal.getByRole("button", { name: "School", exact: true }).click();
  await modal.getByRole("button", { name: "Cornell notes" }).click();
  await modal.getByRole("button", { name: "Use template" }).click();
  await expect(page.getByRole("textbox", { name: "Note title" })).toHaveValue(
    "Cornell notes",
  );
  const editor = page.getByRole("textbox", { name: "Note content" });
  await editor.click();
  await expect(editor).toHaveCSS("outline-style", "none");
  await expect(editor).toContainText("Recall cues");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.waitForURL("**/notes/created-*");
  await expect(editor).toContainText("Recall cues");
  await page.goto("/create");
  await page.getByRole("textbox", { name: "Note title" }).fill("My plans");
  await page.getByRole("button", { name: "Select template" }).click();
  await modal.getByRole("button", { name: "Use template" }).click();
  await expect(editor).toContainText("On the calendar");
  await expect(page.getByRole("textbox", { name: "Note title" })).toHaveValue(
    "My plans",
  );
});

test("saves checklists in their original notes", async ({ page, api }) => {
  api.notes = [
    sampleNote(
      "Studio chores",
      '<p>Keep this introduction.</p><ul data-type="taskList"><li><input type="checkbox" checked><p>Order paper</p></li></ul>',
    ),
  ];
  await api.signIn(page);
  await page.goto("/tasks");
  await expect(
    page.getByRole("checkbox", { name: "Order paper" }),
  ).toBeChecked();
  await page.getByRole("textbox", { name: "Task name" }).fill("Clean brushes");
  await page.getByRole("button", { name: "Add task" }).click();
  const checkbox = page.getByRole("checkbox", { name: "Clean brushes" });
  await checkbox.click();
  await expect(checkbox).toBeChecked();
  await page.getByRole("button", { name: "Schedule Clean brushes" }).click();
  await page.getByRole("button", { name: "Tomorrow", exact: true }).click();
  await expect(page.locator("time[datetime]")).toHaveCount(1);
  await page.reload();
  await expect(checkbox).toBeChecked();
  await expect(page.locator("time[datetime]")).toHaveCount(1);
  await page.getByRole("link", { name: "Open note" }).click();
  await expect(
    page.getByRole("textbox", { name: "Note content" }),
  ).toContainText("Keep this introduction.");
  await expect(page.locator(".tiptap input:checked")).toHaveCount(2);
});

test("draws on patterned paper and saves the image in a note", async ({
  page,
  api,
}) => {
  await api.signIn(page);
  await page.goto("/sketch");
  await page.getByRole("button", { name: "Paper", exact: true }).click();
  await page.getByRole("button", { name: "Grid", exact: true }).click();
  await page.getByRole("button", { name: "Apply" }).click();
  const canvas = page.getByLabel("Sketch canvas");
  const bounds = (await canvas.boundingBox())!;
  await page.mouse.move(bounds.x + 20, bounds.y + 20);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 86, bounds.y + 64, { steps: 6 });
  await page.mouse.up();
  await page.getByRole("button", { name: "Undo stroke" }).click();
  await expect(
    page.getByRole("button", { name: "Done", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Redo stroke" }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.waitForURL("**/notes/created-*");
  await expect(
    page.getByRole("img", { name: "Sketch", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("img", { name: "Sketch", exact: true }),
  ).toBeVisible();
  await page.goto("/notes");
  await expect(page.getByRole("img", { name: "Sketch preview" })).toBeVisible();
});

test("creates a notebook in the welcome tutorial and a tag from the tag dialog", async ({
  page,
  api,
}) => {
  await api.signIn(page);
  const folders: { id: string; name: string; noteCount: number }[] = [];
  const tags: { id: number; name: string; noteCount: number }[] = [];
  await page.route("**/api/folders", async (route) => {
    if (route.request().method() === "POST") {
      folders.push({
        id: "first",
        name: route.request().postDataJSON().name,
        noteCount: 0,
      });
      await route.fulfill({ json: folders[0] });
    } else await route.fulfill({ json: folders });
  });
  await page.route("**/api/tags", async (route) => {
    if (route.request().method() === "POST") {
      tags.push({
        id: 1,
        name: route.request().postDataJSON().name,
        noteCount: 0,
      });
      await route.fulfill({ json: tags[0] });
    } else await route.fulfill({ json: tags });
  });
  await page.goto("/welcome");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "School", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Notebook title" })
    .fill("Studio class");
  await page.getByRole("button", { name: "Create notebook" }).click();
  await expect(page.getByText("Studio class")).toBeVisible();
  await page.goto("/tags");
  await page.getByRole("button", { name: "New tag" }).click();
  const tag = page.getByRole("dialog", { name: "Create tag" });
  await tag.getByLabel("Tag name").fill("Print");
  await tag.getByRole("button", { name: "Lilac" }).click();
  await tag.getByRole("button", { name: "Create", exact: true }).click();
  await page.getByRole("button", { name: /^Print/ }).click();
  await expect(page).toHaveURL(/\/notes$/);
});

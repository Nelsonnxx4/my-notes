import { expect, sampleNote, test } from "./fixtures";

test("undoes a deletion, restores from Trash, and restores an earlier version", async ({ page, api }) => {
  api.notes = [sampleNote("First draft")];
  await api.signIn(page);
  await page.goto("/notes/sample-note");
  const title = page.getByRole("textbox", { name: "Note title" });
  await title.fill("Revised draft");
  await expect.poll(() => api.notes[0].title).toBe("Revised draft");
  await page.getByRole("link", { name: "History" }).click();
  await page.getByRole("button", { name: /First draft/ }).click();
  await page.getByRole("button", { name: "Restore this version" }).click();
  await expect(title).toHaveValue("First draft");
  await page.getByRole("button", { name: "Delete note" }).click();
  await expect(page).toHaveURL(/\/notes$/);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => api.notes.length).toBe(1);
  await page.goto("/notes/sample-note");
  await page.getByRole("button", { name: "Delete note" }).click();
  await expect(page).toHaveURL(/\/notes$/);
  await page.goto("/trash");
  await expect(page.getByRole("heading", { name: "First draft" })).toBeVisible();
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(page.getByText("Trash is empty.")).toBeVisible();
  await page.goto("/notes/sample-note");
  await expect(title).toHaveValue("First draft");
});

for (const choice of ["Use device edits", "Use saved note"]) {
  test("recovers an offline conflict with " + choice, async ({ page, context, api }) => {
    api.notes = [sampleNote("Initial title")];
    await api.signIn(page);
    await page.goto("/notes/sample-note");
    const title = page.getByRole("textbox", { name: "Note title" });
    await expect(title).toHaveValue("Initial title");
    await context.setOffline(true);
    await title.fill("Phone draft");
    await expect(page.getByRole("status").filter({ hasText: "Saved on this device" })).toBeVisible();
    api.notes[0] = { ...api.notes[0], title: "Laptop draft", updatedAt: new Date().toISOString() };
    await context.setOffline(false);
    const review = page.getByRole("dialog", { name: "Resolve note conflict" });
    await expect(review.getByText("Phone draft")).toBeVisible();
    await expect(review.getByText("Laptop draft")).toBeVisible();
    await review.getByRole("button", { name: choice }).click();
    await expect(review).toHaveCount(0);
    const selected = choice === "Use device edits" ? "Phone draft" : "Laptop draft";
    await expect(title).toHaveValue(selected);
    await page.reload();
    await expect(title).toHaveValue(selected);
  });
}

import { test, expect, sampleNote } from "./fixtures";

test("schedule and snooze a note reminder", async ({ page, api }) => {
  api.notes = [sampleNote("Research")];
  await api.signIn(page);
  let item: Record<string, unknown> | undefined;
  await page.route("**/api/reminders**", async (route) => {
    const req = route.request();
    if (req.method() === "GET")
      return route.fulfill({
        json: { items: item ? [item] : [], emailReady: true },
      });
    if (req.method() === "POST") {
      expect(req.postDataJSON()).toMatchObject({
        noteId: "sample-note",
        email: true,
        cadence: "daily",
        label: "Research",
      });
      item = {
        ...req.postDataJSON(),
        id: "a",
        note: { title: "Research" },
        dueAt: new Date(Date.now() - 5000).toISOString(),
      };
      return route.fulfill({ json: item });
    }
    expect(req.postDataJSON().action).toBe("snooze");
    item = { ...item, dueAt: new Date(Date.now() + 600000).toISOString() };
    return route.fulfill({ status: 204 });
  });
  await page.goto("/notes/sample-note");
  await page.getByRole("button", { name: "Remind me" }).click();
  await page.getByRole("combobox", { name: "Repeat" }).selectOption("daily");
  await page.getByLabel("Email me").check();
  await page.getByRole("button", { name: "Save reminder" }).click();
  await page.getByText("Reminder saved", { exact: true }).click();
  await page.getByRole("button", { name: "Snooze 10 min" }).click();
  await expect(page.getByRole("heading", { name: /Upcoming/ })).toBeVisible();
});

test("review writing and transcript before appending plain text", async ({
  page,
  api,
}) => {
  api.notes = [sampleNote("Research")];
  await api.signIn(page);
  await page.route("**/api/workspace/*/memo", (route) =>
    route.fulfill({ json: { id: "memo" } }),
  );
  await page.route("**/api/workspace/*/memo/memo", (route) =>
    route.fulfill({ status: 404 }),
  );
  await page.route("**/api/assistant/write", (route) => {
    expect(route.request().postDataJSON().text).toContain("Draft body");
    return route.fulfill({ json: { text: "<strong>Summary</strong>" } });
  });
  await page.route("**/api/assistant/transcribe/memo", (route) =>
    route.fulfill({ json: { text: "A useful transcript" } }),
  );
  await page.goto("/notes/sample-note");
  const body = page.getByRole("textbox", { name: "Note content" });
  await page.getByRole("button", { name: "Writing assistant" }).click();
  await expect(page.getByText(/Review the suggestion/)).toBeVisible();
  await page.getByRole("button", { name: "Generate", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Suggestion" })).toHaveValue(
    "<strong>Summary</strong>",
  );
  await expect(body).not.toContainText("Summary");
  await page.getByRole("button", { name: "Append to note" }).click();
  await expect(body).toContainText("<strong>Summary</strong>");
  await page.getByRole("button", { name: "Voice memo", exact: true }).click();
  await expect(page.getByText(/transcript may contain mistakes/)).toBeVisible();
  await page.route("**/api/assistant/transcribe/memo", route =>
    route.fulfill({status: 502, json: {message: "Gemini API key missing on server"}}), {times: 1});
  await page.getByRole("button", { name: "Transcribe memo" }).click();
  await expect(page.getByText(/couldn't transcribe this memo/)).toBeVisible();
  await expect(page.getByText(/Gemini|OpenAI|API key/)).toHaveCount(0);
  await page.getByRole("button", { name: "Transcribe memo" }).click();
  await expect(page.getByRole("textbox", { name: "Transcript" })).toHaveValue("A useful transcript");
  await page
    .getByRole("textbox", { name: "Transcript" })
    .fill("Edited transcript");
  await page.getByRole("button", { name: "Append to note" }).click();
  await expect(body).toContainText("Edited transcript");
  await expect(body).toContainText("Draft body");
});

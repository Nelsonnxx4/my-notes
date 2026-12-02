import axe from "axe-core";
import type { Page } from "@playwright/test";
import { expect, sampleNote, test } from "./fixtures";

async function checkAccessibility(page: Page) {
  await page.addScriptTag({ content: axe.source });
  const issues = await page.evaluate(async () => {
    const result = await window.axe.run(document, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
      },
    });
    return result.violations.map((v) => ({
      rule: v.id,
      elements: v.nodes.map((n) => n.target),
    }));
  });
  expect(issues).toEqual([]);
}

test("keeps account help, search and note tags accessible", async ({
  page,
  api,
}) => {
  test.setTimeout(120000);
  await api.signIn(page);
  api.notes = [sampleNote("Workspace study")];
  await page.goto("/notes/sample-note");
  await page.getByRole("button", { name: /Account menu/ }).click();
  await expect(
    page.getByRole("button", { name: "Help", exact: true }),
  ).toBeVisible();
  await checkAccessibility(page);
  await page.getByRole("button", { name: "Help", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Keyboard shortcuts" }),
  ).toBeVisible();
  await checkAccessibility(page);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+k");
  await expect(
    page.getByRole("dialog", { name: "Command palette" }),
  ).toBeVisible();
  await checkAccessibility(page);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Add tag", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Find or create a tag" }),
  ).toBeFocused();
  await checkAccessibility(page);
});

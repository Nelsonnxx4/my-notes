import { afterEach, expect, it } from "vitest";
import { draftKey, listDrafts, readDraft, type NoteDraft } from "@/lib/editorDrafts";

const draft: NoteDraft = { kind: "note", title: "A private draft", font: "inter", content: "<p>Idea</p>", tagIds: [], folderId: null };
afterEach(() => localStorage.clear());

it("lists only the active account's drafts and preserves distinct drafts with the same title", () => {
  localStorage.setItem(draftKey("writer", "first"), JSON.stringify(draft));
  localStorage.setItem(draftKey("writer", "second"), JSON.stringify(draft));
  localStorage.setItem(draftKey("writer:other", "private"), JSON.stringify(draft));
  expect(listDrafts("writer").map(d => d.href).sort()).toEqual(["/create?draft=first", "/create?draft=second"]);
  expect(listDrafts("guest")).toEqual([]);
});

it("skips malformed sketch strokes without blocking other drafts", () => {
  const key = draftKey("writer", "sketch");
  localStorage.setItem(key, JSON.stringify({ kind: "sketch", title: "Broken", strokes: [null], redo: [], paper: "Dots" }));
  expect(readDraft(key)).toBeNull();
  expect(listDrafts("writer")).toEqual([]);
});

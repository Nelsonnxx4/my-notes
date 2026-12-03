import type { NoteFont } from "./noteDocument";

export const papers = ["Plain", "Dots", "Lines", "Grid"] as const;
export type Paper = (typeof papers)[number];
export type Tool = "pen" | "marker" | "eraser";
export type Point = { x: number; y: number };
export type Stroke = {
  tool: Tool;
  color: string;
  width: number;
  points: Point[];
};

export type NoteDraft = {
  kind: "note";
  title: string;
  content: string;
  font: NoteFont;
  folderId: string | null;
  tagIds: number[];
};
export type SketchDraft = {
  kind: "sketch";
  title: string;
  strokes: Stroke[];
  redo: Stroke[];
  paper: Paper;
  includePaper: boolean;
  tool: Tool;
  color: string;
  size: number;
  zoom: number;
};
export type EditorDraft = (NoteDraft | SketchDraft) & { savedAt?: number };
const prefix = (userId: string) =>
  "notlify:editor-draft:" + encodeURIComponent(userId) + ":";
export const draftKey = (userId: string, id: string) => prefix(userId) + id;

function validStroke(stroke: Stroke) {
  return stroke && ["pen", "marker", "eraser"].includes(stroke.tool) &&
    typeof stroke.color === "string" && Number.isFinite(stroke.width) &&
    Array.isArray(stroke.points) && stroke.points.length > 0 &&
    stroke.points.every(point => point && Number.isFinite(point.x) && Number.isFinite(point.y));
}

export function readDraft(key: string): EditorDraft | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "null");
    if (typeof value?.title !== "string") return null;
    if (
      value.kind === "note" &&
      typeof value.content === "string" &&
      Array.isArray(value.tagIds) &&
      value.tagIds.every(Number.isInteger) &&
      (value.folderId === null || typeof value.folderId === "string") &&
      ["inter", "georgia", "mono"].includes(value.font)
    )
      return value;
    if (
      value.kind === "sketch" &&
      Array.isArray(value.strokes) &&
      value.strokes.every(validStroke) &&
      Array.isArray(value.redo) &&
      value.redo.every(validStroke) &&
      ["pen", "marker", "eraser"].includes(value.tool) &&
      Number.isFinite(value.zoom) && Number.isFinite(value.size) &&
      typeof value.color === "string" && typeof value.includePaper === "boolean" &&
      papers.includes(value.paper)
    )
      return value;
  } catch {
    /* An unavailable or damaged draft cannot be restored. */
  }
  return null;
}

export function listDrafts(userId: string) {
  const drafts: { key: string; title: string; kind: EditorDraft["kind"]; savedAt: number; href: string }[] = [];
  try {
    const start = prefix(userId);
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(start)) continue;
      const draft = readDraft(key);
      if (draft)
        drafts.push({
          key,
          kind: draft.kind,
          savedAt: typeof draft.savedAt === "number" && Number.isFinite(draft.savedAt) ? draft.savedAt : 0,
          title: draft.title.trim() || "Untitled " + draft.kind,
          href:
            (draft.kind === "note" ? "/create" : "/sketch") +
            "?draft=" +
            encodeURIComponent(key.slice(start.length)),
        });
    }
  } catch {
    /* The workspace still works when browser storage is unavailable. */
  }
  return drafts.sort((a, b) => b.savedAt - a.savedAt || a.title.localeCompare(b.title) || a.key.localeCompare(b.key));
}

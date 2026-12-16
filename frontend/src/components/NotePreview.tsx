import { sanitizeNoteHtml } from "@/lib/sanitizeHtml";
import { readNoteDocument } from "@/lib/noteDocument";

export default function NotePreview({ title, content }: { title: string; content: string | null }) {
  return <article className="max-h-64 overflow-auto rounded-lg border border-[var(--app-border)] p-3 break-words">
    <h3 className="mb-2 font-semibold">{title || "Untitled note"}</h3>
    <div dangerouslySetInnerHTML={{ __html: sanitizeNoteHtml(readNoteDocument(content ?? "").html) }} />
  </article>;
}

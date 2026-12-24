import { secondaryButton } from "@/styles/buttons";
import type { Note } from "@/types";

import { useState } from "react";
import { Download, Loader2, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import { useNotes } from "@/hooks/queries/useNotes";
import { deleteNote } from "@/api/notes.api";

const stripHtml = (html: string): string => {
  return (
    new DOMParser().parseFromString(html, "text/html").body.textContent ?? ""
  );
};

const noteToMarkdown = (note: Note): string => {
  const title = `# ${note.title}`;
  const tags =
    note.tags && note.tags.length > 0
      ? `Tags: ${note.tags.map((t) => `#${t.name}`).join(" ")}`
      : "";
  const body = stripHtml(note.content ?? "");
  const updated = `_Updated: ${new Date(note.updatedAt).toLocaleString()}_`;

  return [title, tags, body, updated].filter(Boolean).join("\n\n");
};

const download = (filename: string, content: string, mime: string) => {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");

  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

const DataSettings = () => {
  const { data: notes = [], isLoading } = useNotes();
  const queryClient = useQueryClient();
  const [showConfirm, setShowConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const exportMarkdown = () => {
    const content = notes.map(noteToMarkdown).join("\n\n---\n\n");

    download("my-notes.md", content, "text/markdown");
  };

  const exportText = () => {
    const content = notes
      .map((n) => `${n.title}\n\n${stripHtml(n.content ?? "")}`)
      .join("\n\n---\n\n");

    download("my-notes.txt", content, "text/plain");
  };

  const exportJson = () => {
    const payload = notes.map((n) => ({
      id: n.id,
      title: n.title,
      content: stripHtml(n.content ?? ""),
      tags: n.tags?.map((t) => t.name) ?? [],
      isFavorite: n.isFavorite,
      isPinned: n.isPinned,
      isArchived: n.isArchived,
      createdAt: n.createdAt,
      updatedAt: n.updatedAt,
    }));

    download(
      "my-notes.json",
      JSON.stringify(payload, null, 2),
      "application/json",
    );
  };

  const handleDeleteAll = async () => {
    setDeleting(true);
    try {
      await Promise.all(notes.map((n) => deleteNote(n.id)));
      queryClient.invalidateQueries({ queryKey: ["notes"] });
    } finally {
      setDeleting(false);
      setShowConfirm(false);
    }
  };

  const exportOptions = [
    { fmt: "Markdown (.md)", desc: "Best for most apps", fn: exportMarkdown },
    { fmt: "Plain text (.txt)", desc: "Universal format", fn: exportText },
    { fmt: "JSON", desc: "For developers", fn: exportJson },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-semibold text-[var(--app-text)] mb-3">Export</h3>
        <p className="text-xs text-[var(--app-muted)] mb-3">
          Download the {isLoading ? "" : notes.length} unarchived {notes.length === 1 ? "note" : "notes"} in your workspace.
        </p>
        <div className="flex flex-wrap gap-2">
          {exportOptions.map(({ fmt, desc, fn }) => (
            <button
              key={fmt}
              className="group flex w-52 max-w-full items-center justify-between gap-3 rounded-xl border border-[var(--app-control)] px-3 py-2.5 transition hover:bg-[var(--app-raised)] cursor-pointer disabled:opacity-50"
              disabled={isLoading || notes.length === 0}
              type="button"
              onClick={fn}
            >
              <div className="text-left">
                <p className="text-sm font-medium text-[var(--app-text)]">{fmt}</p>
                <p className="text-xs text-[var(--app-muted)]">{desc}</p>
              </div>
              <Download
                className="shrink-0 text-[var(--app-muted)] group-hover:text-green-400 transition"
                size={15}
                strokeWidth={1.5}
              />
            </button>
          ))}
        </div>
      </div>

      <hr className="border-[var(--app-rule)]" />

      <div>
        <h3 className="text-base font-semibold text-[var(--app-negative)] mb-1">
          Danger zone
        </h3>
        <p className="text-xs text-[var(--app-muted)] mb-3">
          Recover deleted notes from Trash.
        </p>

        {!showConfirm ? (
          <button
            className="inline-flex min-h-11 max-w-full items-center gap-2 px-3 py-2 rounded-xl border border-[var(--app-negative)] text-[var(--app-negative)] text-sm font-medium hover:bg-[var(--app-danger-soft)] transition cursor-pointer disabled:opacity-50"
            disabled={notes.length === 0}
            type="button"
            onClick={() => setShowConfirm(true)}
          >
            <Trash2 size={15} strokeWidth={1.5} />
            Delete all notes
          </button>
        ) : (
          <div className="w-fit max-w-full p-4 rounded-xl border border-[var(--app-negative)] bg-[var(--app-danger-soft)] space-y-3">
            <p className="text-sm text-[var(--app-negative)] font-medium">
              Are you sure? This will move all {notes.length}{" "}
              notes to Trash.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                className={secondaryButton + " min-h-11 px-3 py-2 text-sm cursor-pointer"}
                disabled={deleting}
                type="button"
                onClick={() => setShowConfirm(false)}
              >
                Cancel
              </button>
              <button
                className="min-h-11 px-3 py-2 rounded-lg bg-red-500 text-white text-sm font-medium hover:bg-red-600 transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-70"
                disabled={deleting}
                type="button"
                onClick={handleDeleteAll}
              >
                {deleting && (
                  <Loader2
                    className="motion-safe:animate-spin"
                    size={14}
                    strokeWidth={1.5}
                  />
                )}
                {deleting ? "Deleting…" : "Yes, delete all"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DataSettings;

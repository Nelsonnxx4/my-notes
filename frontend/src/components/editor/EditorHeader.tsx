import { secondaryButton } from "@/styles/buttons";
import { ArrowLeft, Pin, Trash2, Loader2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { Note } from "@/types";
import { deleteNote, updateNote } from "@/api/notes.api";

interface Props {
  children?: React.ReactNode;
  note: Note;
  isSaving: boolean;
  onDeleted: () => void;
}

const EditorHeader = ({ note, isSaving, children, onDeleted }: Props) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { mutate: remove } = useMutation({
    mutationFn: () => deleteNote(note.id),
    onSuccess: () => {
      onDeleted();
      queryClient.invalidateQueries({ queryKey: ["notes"] });
      navigate("/notes", { replace: true });
    },
  });

  const { mutate: togglePin } = useMutation({
    mutationFn: () => updateNote(note.id, { is_pinned: !note.isPinned }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["note", note.id] });
      queryClient.invalidateQueries({ queryKey: ["notes"] });
    },
  });

  return (
    <header className="mb-3 flex items-center gap-1 px-[var(--mobile-gutter,1.25rem)] py-1 sm:gap-3 lg:border-b lg:border-[var(--app-rule)] lg:py-2">
      <button
        aria-label="Go back"
        className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-[var(--app-raised)]"
        onClick={() => navigate(-1)}
      >
        <ArrowLeft size={20} />
      </button>

      {children}
      <span className="min-w-0 flex-1 truncate text-sm text-[var(--app-muted)]">{note.title || "Untitled note"}</span>
      <div className="flex items-center gap-0.5 sm:gap-2">
        <Link to={`/notes/${note.id}/history`} className="rounded px-2 py-3 text-sm">History</Link>
        {isSaving && (
          <span className="flex items-center gap-1 text-xs text-[var(--app-muted)]">
            <Loader2 className="motion-safe:animate-spin" size={12} />
            Saving…
          </span>
        )}

        <button
          aria-label="Pin note"
          aria-pressed={note.isPinned}
          className={note.isPinned
            ? "rounded-[var(--app-radius-control)] border border-[var(--app-focus)] bg-[var(--app-focus-soft)] p-3 text-[var(--app-focus)]"
            : secondaryButton + " p-3"}
          type="button"
          onClick={() => togglePin()}
        >
          <Pin size={18} strokeWidth={1.5} />
        </button>

        <button
          aria-label="Delete note"
          className={secondaryButton + " p-3 hover:text-[var(--app-negative)]"}
          onClick={() => {
            remove();
          }}
        >
          <Trash2 size={18} strokeWidth={1.5} />
        </button>
      </div>
    </header>
  );
};

export default EditorHeader;

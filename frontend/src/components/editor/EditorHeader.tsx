import { secondaryButton } from "@/styles/buttons";
import { ArrowLeft, Pin, Trash2, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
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
      navigate(-1);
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
    <header className="mb-3 flex items-center gap-3 border-b border-[var(--app-rule)] px-5 py-2">
      <button
        aria-label="Go back"
        className={secondaryButton + " p-3"}
        onClick={() => navigate(-1)}
      >
        <ArrowLeft size={20} />
      </button>

      {children}
      <span className="min-w-0 flex-1 truncate text-sm text-[var(--app-muted)]">{note.title || "Untitled note"}</span>
      <div className="flex items-center gap-2">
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
            if (confirm("Delete this note? This cannot be undone.")) remove();
          }}
        >
          <Trash2 size={18} strokeWidth={1.5} />
        </button>
      </div>
    </header>
  );
};

export default EditorHeader;

import { primaryButton } from "@/styles/buttons";
import { motion } from "framer-motion";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useFolders } from "@/hooks/useFolder";
import { Plus, Loader2, NotebookText } from "lucide-react";

import NoteCard from "@/components/notes/NoteCard";
import { useNotes } from "@/hooks/queries/useNotes";
import { hashColor } from "@/utils/noteColors";
import { useAppearance } from "@/contexts/AppearanceContext";
import { useNoteFilters } from "@/contexts/NoteFiltersContext";

const GRID_COLS = {
  comfortable: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
  compact: "grid-cols-1 md:grid-cols-3 lg:grid-cols-4",
};

const NotesPage = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const folderId = params.get("folder");
  const { data: folders } = useFolders();
  const folder = folders?.find(item => item.id === folderId);
  const newNotePath = folderId ? "/create?folder=" + encodeURIComponent(folderId) : "/create";
  const { search, filters } = useNoteFilters();
  const { data: allNotes = [], isLoading } = useNotes(
    search || filters.tagId !== undefined
      ? {
          ...(search && { q: search }),
          ...(filters.tagId !== undefined && { tag: filters.tagId }),
        }
      : undefined,
  );
  const { compactMode, gridLayout } = useAppearance();

  const notes = allNotes.filter(note => (!filters.pinned || note.isPinned) && (!folderId || note.folderId === folderId));

  return (
    <main className="min-h-screen px-4 md:px-6 xl:px-10 pt-20 pb-28 md:pt-20">
      <div className="flex items-center justify-between mb-6">
        <div>
          {folderId && <Link to="/folders" className="text-sm text-[var(--app-focus)] underline">Folders</Link>}
          <h1 className="text-[clamp(1.6rem,3vw,2.15rem)] leading-tight font-medium tracking-tight text-[var(--app-text)]">{folderId ? folder?.name ?? "Folder notes" : "All Notes"}</h1>
          <p className="text-sm text-[var(--app-muted)] mt-0.5">
            {notes.length} note{notes.length !== 1 ? "s" : ""}
          </p>
        </div>
        <button
          className={primaryButton + " flex items-center gap-1.5 px-4 py-2 text-sm cursor-pointer"}
          type="button"
          onClick={() => navigate(newNotePath)}
        >
          <Plus size={15} strokeWidth={2} />
          New note
        </button>
      </div>

      {isLoading && (
        <div className="flex justify-center py-24">
          <Loader2
            className="animate-spin text-[var(--app-positive)]"
            size={28}
            strokeWidth={1.5}
          />
        </div>
      )}

      {!isLoading && notes.length === 0 && (
        <div className="flex flex-col items-center py-24 text-center">
          <NotebookText
            className="text-[var(--app-faint)] mb-4"
            size={48}
            strokeWidth={1}
          />
          <p className="text-[var(--app-muted)] font-medium">
            {search
              ? `No notes match "${search}"`
              : filters.pinned
                ? "No pinned notes"
                : "No notes yet"}
          </p>
          {!search && !filters.pinned && (
            <button
              className="mt-4 text-[var(--app-positive)] text-sm font-medium hover:underline"
              type="button"
              onClick={() => navigate(newNotePath)}
            >
              Create your first note →
            </button>
          )}
        </div>
      )}

      {!isLoading && notes.length > 0 && (
        <section
          className={`grid ${GRID_COLS[gridLayout]} ${compactMode ? "gap-1.5" : "gap-3"}`}
        >
          {notes.map((note, i) => (
            <motion.div
              key={note.id}
              animate={{ opacity: 1, scale: 1 }}
              initial={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.3, delay: Math.min(i, 3) * 0.04 }}

            >
              <NoteCard
                color={hashColor(note.id)}
                content={note.content ?? ""}
                isFavorite={note.isFavorite}
                isPinned={note.isPinned}
                noteId={note.id}
                tags={note.tags}
                title={note.title}
                updatedAt={note.updatedAt}

              />
            </motion.div>
          ))}
        </section>
      )}
    </main>
  );
};

export default NotesPage;

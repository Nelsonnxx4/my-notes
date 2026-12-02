import { BookStack } from "trazo-stickers";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Archive, Loader2 } from "lucide-react";

import NoteCard from "@/components/notes/NoteCard";
import { useArchivedNotes } from "@/hooks/queries/useNotes";
import { Note } from "@/types";
import { hashColor } from "@/utils/noteColors";
import { useAppearance } from "@/contexts/AppearanceContext";

const GRID_COLS = {
  comfortable: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
  compact: "grid-cols-1 md:grid-cols-3 lg:grid-cols-4",
};

const ArchivePage: React.FC = () => {
  const { data: notes = [], isLoading } = useArchivedNotes();
  const { compactMode, gridLayout } = useAppearance();

  return (
    <main className="min-h-screen px-4 md:px-6 xl:px-10 pt-20 pb-28 md:pt-20">
      <motion.div
        animate={{ opacity: 1, scale: 1 }}
        className="mb-8"
        initial={{ opacity: 0, scale: 0.97 }}
        transition={{ duration: 0.35 }}
      >
        <div className="flex items-center gap-2 mb-1">
          <Archive className="h-5 w-5 text-[var(--app-positive)]" strokeWidth={1.5} />
          <h1 className="text-[clamp(1.6rem,3vw,2.15rem)] leading-tight font-medium tracking-tight text-[var(--app-text)]">Archive</h1>
        </div>
        <p className="text-[var(--app-muted)] text-sm">Notes you&apos;ve archived.</p>
      </motion.div>

      {isLoading ? (
        <div className="flex justify-center py-24">
          <Loader2
            className="animate-spin text-[var(--app-positive)]"
            size={28}
            strokeWidth={1.5}
          />
        </div>
      ) : notes.length === 0 ? (
        <div className="flex flex-col items-center py-24 text-center">
          <BookStack aria-hidden="true" className="mb-4 size-24" rotate={-6} />
          <p className="text-[var(--app-muted)] text-sm">No archived notes.</p>
          <Link to="/notes" className="mt-3 text-sm font-semibold text-[var(--app-focus)] hover:underline">Choose a note to archive</Link>
        </div>
      ) : (
        <section
          className={`grid ${GRID_COLS[gridLayout]} ${compactMode ? "gap-1.5" : "gap-3"}`}
        >
          {notes.map((note: Note, i: number) => (
            <motion.div
              key={note.id}
              animate={{ opacity: 1, scale: 1 }}
              initial={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.3, delay: Math.min(i, 3) * 0.04 }}

            >
              <NoteCard
                color={hashColor(note.id)}
                content={note.content ?? ""}
                isArchived={note.isArchived}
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

export default ArchivePage;

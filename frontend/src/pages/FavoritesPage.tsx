import LoadingSkeleton from "@/components/LoadingSkeleton";
import { Highlighter } from "trazo-stickers";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Star } from "lucide-react";

import NoteCard from "@/components/notes/NoteCard";
import { useFavorites } from "@/hooks/useFavorites";
import { hashColor } from "@/utils/noteColors";
import { useAppearance } from "@/contexts/AppearanceContext";

const FavoritesPage: React.FC = () => {
  const { data: notes = [], isLoading } = useFavorites();
  const { compactMode, gridLayout } = useAppearance();
  const gridCols =
    gridLayout === "compact"
      ? "grid-cols-1 md:grid-cols-3 lg:grid-cols-4"
      : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3";

  return (
    <main className="mobile-workspace-page min-h-screen px-4 md:px-6 xl:px-10 pt-20 pb-28 md:pt-20">
      <motion.div
        animate={{ opacity: 1, scale: 1 }}
        className="mb-8"
        initial={{ opacity: 0, scale: 0.97 }}
        transition={{ duration: 0.35 }}
      >
        <div className="flex items-center gap-2 mb-1">
          <Star className="h-5 w-5 text-[var(--app-positive)]" strokeWidth={1.5} />
          <h1 className="mobile-page-title text-[clamp(1.6rem,3vw,2.15rem)] leading-tight font-medium tracking-tight text-[var(--app-text)]">Favourites</h1>
        </div>
        <p className="text-[var(--app-muted)] text-sm">
          {!isLoading && <>{notes.length} favourited note{notes.length !== 1 ? "s" : ""}</>}
        </p>
      </motion.div>

      {isLoading ? (
        <LoadingSkeleton label="Loading favourites" shape="cards" />
      ) : notes.length === 0 ? (
        <div className="flex flex-col items-center py-[clamp(2rem,8svh,4rem)] text-center lg:py-24">
          <Highlighter aria-hidden="true" className="mb-4 size-16 min-[420px]:size-20 lg:size-24" rotate={-6} />
          <p className="text-[var(--app-muted)] text-sm">No favourites yet.</p>
          <p className="text-[var(--app-muted)] text-xs mt-1">
            Open any note and tap the star to add it here.
          </p>
          <Link to="/notes" className="mt-3 text-sm font-semibold text-[var(--app-focus)] hover:underline">Browse notes</Link>
        </div>
      ) : (
        <section
          className={`grid ${gridCols} ${compactMode ? "gap-1.5" : "gap-3"}`}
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

export default FavoritesPage;

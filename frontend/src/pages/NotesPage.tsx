import LoadingSkeleton from "@/components/LoadingSkeleton";
import { SpiralNotebook } from "trazo-stickers";
import { primaryButton } from "@/styles/buttons";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useFolders } from "@/hooks/useFolder";
import { Plus } from "lucide-react";

import NoteCard from "@/components/notes/NoteCard";
import { useNotes } from "@/hooks/queries/useNotes";
import { hashColor } from "@/utils/noteColors";
import { useAppearance } from "@/contexts/AppearanceContext";
import { useNoteFilters } from "@/contexts/NoteFiltersContext";
import NotesSearch from "@/components/notes/NotesSearch";
import useMediaQuery from "@/hooks/useMediaQuery";

const GRID_COLS = {
  comfortable: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
  compact: "grid-cols-1 md:grid-cols-3 lg:grid-cols-4",
};

const NotesPage = () => {
  const desktop = useMediaQuery("(min-width: 1101px)");
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const folderId = params.get("folder");
  const { data: folders } = useFolders();
  const folder = folders?.find(item => item.id === folderId);
  const newNotePath = folderId ? "/create?folder=" + encodeURIComponent(folderId) : "/create";
  const { search, filters, clearFilters } = useNoteFilters();
  const [settledSearch, setSettledSearch] = useState(search);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettledSearch(search), 180);
    return () => window.clearTimeout(timer);
  }, [search]);
  const query = search && settledSearch;
  const { data: allNotes = [], isLoading } = useNotes(
    query || filters.tagId !== undefined
      ? {
          ...(query && { q: query }),
          ...(filters.tagId !== undefined && { tag: filters.tagId }),
        }
      : undefined,
  );
  const { compactMode, gridLayout } = useAppearance();

  const notes = allNotes.filter(note => (!filters.pinned || note.isPinned) && (!folderId || note.folderId === folderId));

  return (
    <main className="mobile-workspace-page min-h-svh px-4 pt-19 pb-28 md:px-6 md:pt-20 min-[1101px]:pb-12 xl:px-10">
      <div className="mb-4 flex items-center justify-between gap-3 min-[1101px]:mb-6">
        <div className="min-w-0">
          {folderId && <Link to="/folders" className="text-sm text-[var(--app-focus)] underline">Folders</Link>}
          <h1 className="mobile-page-title text-[clamp(1.6rem,3vw,2.15rem)] leading-tight font-medium tracking-tight wrap-anywhere text-[var(--app-text)]">{folderId ? folder?.name ?? "Folder notes" : "All Notes"}</h1>
          <p className="text-sm text-[var(--app-muted)] mt-0.5">
            {!isLoading && <>{notes.length} note{notes.length !== 1 ? "s" : ""}</>}
          </p>
        </div>
        <button
          className={primaryButton + " flex min-h-11 shrink-0 items-center gap-1.5 px-3 text-sm min-[1101px]:min-h-9 min-[1101px]:px-4"}
          type="button"
          onClick={() => navigate(newNotePath)}
        >
          <Plus size={15} strokeWidth={2} />
          New note
        </button>
      </div>
      {!desktop && <div className="mb-5 min-[1101px]:hidden"><NotesSearch /></div>}

      {isLoading && (
        <LoadingSkeleton label="Loading notes" shape="cards" />
      )}

      {!isLoading && notes.length === 0 && (
        <div className="flex flex-col items-center py-[clamp(2rem,8svh,4rem)] text-center lg:py-24">
          <SpiralNotebook aria-hidden="true" className="mb-4 size-16 min-[420px]:size-20 lg:size-28" rotate={-8} />
          <p className="text-[var(--app-muted)] font-medium">
            {query
              ? `No notes match "${query}"`
              : filters.pinned
                ? "No pinned notes"
                : filters.tagId !== undefined ? "No notes with this tag" : "No notes yet"}
          </p>
          {(query || filters.pinned || filters.tagId !== undefined) && <button type="button" className="mt-3 min-h-11 text-sm font-semibold text-[var(--app-focus)] hover:underline" onClick={clearFilters}>Clear search and filters</button>}
          {!query && !filters.pinned && filters.tagId === undefined && (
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
          {notes.map((note) => (
              <NoteCard
                key={note.id}
                color={hashColor(note.id)}
                content={note.content ?? ""}
                isFavorite={note.isFavorite}
                isPinned={note.isPinned}
                noteId={note.id}
                tags={note.tags}
                title={note.title}
                updatedAt={note.updatedAt}
              />
          ))}
        </section>
      )}
    </main>
  );
};

export default NotesPage;

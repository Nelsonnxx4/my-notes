import { BookStack, OpenBook, YellowPencil } from "trazo-stickers";
import { primaryButton } from "@/styles/buttons";
import { ArrowRight, Loader2, PenLine } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import WorkspaceDialog from "@/components/WorkspaceDialog";
import { WelcomeTour } from "./WelcomePage";

import NoteCard from "@/components/notes/NoteCard";
import FolderCard from "@/components/folders/FolderCard";
import { useNoteFilters } from "@/contexts/NoteFiltersContext";
import { FOLDER_COLORS } from "@/pages/FolderPage";
import { useNotes } from "@/hooks/queries/useNotes";
import { useFolders } from "@/hooks/useFolder";
import { useAuth } from "@/contexts/AuthContext";
import { displayNameKey } from "@/lib/authSession";
import { hashColor, hashIndex } from "@/utils/noteColors";
import { useAppearance } from "@/contexts/AppearanceContext";

const now = new Date();
const hour = now.getHours();
const greeting =
  hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

const SectionHeader: React.FC<{ label: string; to: string }> = ({
  label,
  to,
}) => (
  <div className="mb-4 flex items-center justify-between">
    <h2 className="text-base font-semibold text-[var(--app-text)]">{label}</h2>
    <Link
      className="flex items-center gap-1 text-sm font-medium text-[var(--app-muted)] hover:text-[var(--app-text)]"
      to={to}
    >
      View all <ArrowRight size={13} strokeWidth={2} />
    </Link>
  </div>
);

const HomePage: React.FC = () => {
  const { clearFilters } = useNoteFilters();
  const navigate = useNavigate();
  const { user } = useAuth();
  const location = useLocation();
  const [tour, setTour] = useState(() => Boolean(location.state?.welcome && user && !localStorage.getItem("app:welcomed:" + user.id)));
  const { data: notes = [], isLoading } = useNotes();
  const { data: folders = [] } = useFolders();

  const recentNotes = notes.slice(0, 7).map((note) => ({
    ...note,
    color: hashColor(note.id),
  }));

  const recentFolders = folders.slice(0, 4).map((folder) => ({
    ...folder,
    colorScheme: FOLDER_COLORS[hashIndex(folder.id, FOLDER_COLORS.length)],
  }));

  const { compactMode, gridLayout } = useAppearance();

  const gridCols =
    gridLayout === "compact"
      ? "grid-cols-1 md:grid-cols-3 lg:grid-cols-4"
      : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3";
  const emailPrefix = user?.email?.split("@")[0] ?? "there";
  const displayName = (user ? localStorage.getItem(displayNameKey(user.id)) : null) ?? emailPrefix;
  const latestNote = recentNotes[0];
  const notePreview = latestNote?.content
    ?.replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return (
    <main className="min-h-screen px-4 pb-28 pt-20 md:px-6 md:pb-12 md:pt-20 xl:px-10">
      <div className="motion-safe:transition-[opacity,scale] motion-safe:duration-300 motion-safe:starting:scale-[.97] motion-safe:starting:opacity-0 mb-8">
        <p className="mb-1 text-sm text-[var(--app-muted)]">
          {now.toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </p>
        <h1 className="text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.12] font-medium tracking-tight wrap-anywhere text-[var(--app-text)]">
          {greeting}, {displayName}
        </h1>
      </div>

      <section className="relative isolate overflow-hidden rounded-l-md rounded-r-[20px] bg-ink text-paper shadow-[inset_6px_0_#30313a,inset_8px_0_#101118,0_3px_0_var(--app-control)] motion-safe:transition-[opacity,scale] motion-safe:duration-300 motion-safe:starting:scale-[.97] motion-safe:starting:opacity-0 motion-safe:delay-75 mb-10">
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden w-1/3 overflow-hidden bg-[#ddf2e6] sm:block">
          <BookStack className="absolute top-1/2 left-1/2 h-auto w-3/4 -translate-1/2" rotate={-8} />
          <YellowPencil className="absolute right-1 bottom-1 size-14" rotate={15} />
        </div>
        <div className="w-full p-[clamp(1.25rem,3vw,2.5rem)] sm:w-2/3">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-widest text-emerald-200 uppercase"><PenLine size={15} /> {latestNote ? "Continue writing" : "Your notebook"}</p>
          <h2 className="my-4 line-clamp-2 text-[clamp(1.9rem,4vw,3.6rem)] leading-[1.05] font-medium tracking-tight wrap-anywhere">{latestNote?.title || (latestNote ? "Untitled note" : "Start a fresh page.")}</h2>
          {notePreview && <p className="mb-6 truncate text-zinc-300">{notePreview}</p>}
          <button className={primaryButton + " inline-flex min-h-11 items-center gap-3 px-5 text-sm"} onClick={() => navigate(latestNote ? `/notes/${latestNote.id}` : "/create")}>
            {latestNote ? "Resume note" : "Create a note"} <ArrowRight size={16} />
          </button>
          {!latestNote && <Link to="/folders" className="ml-4 inline-flex min-h-11 items-center gap-2 text-sm underline underline-offset-4"><OpenBook size={20} />Create a folder</Link>}
        </div>
      </section>

      <Link to="/welcome" className="mb-5 inline-flex min-h-10 items-center gap-2 text-sm font-medium text-[var(--app-focus)]"><OpenBook size={21}/>Welcome tour</Link>
      {tour && <WorkspaceDialog title="Welcome" isOpen className="w-[min(46rem,calc(100%-1rem))]!" onClose={() => {
        if (user) localStorage.setItem("app:welcomed:" + user.id, "true");
        setTour(false);
      }}><WelcomeTour onClose={() => setTour(false)}/></WorkspaceDialog>}

      {(isLoading || recentNotes.length > 0) && <SectionHeader label="Recent notes" to="/notes" />}

      {isLoading ? (
        <div className="flex min-h-40 items-center justify-center rounded-[var(--app-radius-card)] border border-[var(--app-border)] bg-[var(--app-surface)]">
          <Loader2
            className="animate-spin text-[var(--app-muted)]"
            size={24}
            strokeWidth={1.5}
          />
        </div>
      ) : recentNotes.length === 0 ? null : (
        <section
          className={`grid ${gridCols} ${compactMode ? "gap-1.5" : "gap-3"}`}
        >
          {recentNotes.map((note) => (
            <div key={note.id}>
              <NoteCard
                color={note.color}
                content={note.content ?? ""}
                isFavorite={note.isFavorite}
                isPinned={note.isPinned}
                noteId={note.id}
                tags={note.tags}
                title={note.title}
                updatedAt={note.updatedAt}

              />
            </div>
          ))}
        </section>
      )}
      <div className="mt-10">
        <SectionHeader label="Recent folders" to="/folders" />
        <section
          className={`flex flex-wrap mb-10 ${compactMode ? "gap-1.5" : "gap-3"}`}
        >
          {recentFolders.length === 0 ? (
            <p className="py-2 text-sm text-[var(--app-muted)]">
              No folders yet.
            </p>
          ) : (
            recentFolders.map((folder) => (
              <Link key={folder.id} to={"/notes?folder=" + encodeURIComponent(folder.id)} onClick={clearFilters} className="block rounded-xl">
                <FolderCard
                  colorScheme={folder.colorScheme}
                  count={folder.noteCount}
                  title={folder.name}
                />
              </Link>
            ))
          )}
        </section>
      </div>
    </main>
  );
};

export default HomePage;

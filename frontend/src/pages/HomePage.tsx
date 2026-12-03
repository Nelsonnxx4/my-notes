import LoadingSkeleton from "@/components/LoadingSkeleton";
import { BookStack, OpenBook, YellowPencil } from "trazo-stickers";
import { primaryButton } from "@/styles/buttons";
import { ArrowRight, PenLine, Pencil } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { lazy, Suspense, useEffect, useState } from "react";
import WorkspaceDialog from "@/components/WorkspaceDialog";

import NoteCard from "@/components/notes/NoteCard";
import FolderCard, { FOLDER_COLORS } from "@/components/folders/FolderCard";
import { useNoteFilters } from "@/contexts/NoteFiltersContext";
import { useNotes } from "@/hooks/queries/useNotes";
import { useFolders } from "@/hooks/useFolder";
import { useAuth } from "@/contexts/AuthContext";
import { accountDisplayName } from "@/lib/authSession";
import { hashColor, hashIndex } from "@/utils/noteColors";
import { useAppearance } from "@/contexts/AppearanceContext";
import { listDrafts } from "@/lib/editorDrafts";

const WelcomeTour = lazy(() => import("./WelcomePage").then(({ WelcomeTour }) => ({ default: WelcomeTour })));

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
      className="flex min-h-11 items-center gap-1 text-sm font-medium text-[var(--app-muted)] hover:text-[var(--app-text)]"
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
  const [drafts, setDrafts] = useState(() => user ? listDrafts(user.id) : []);
  useEffect(() => {
    if (!user) return;
    const update = (event: StorageEvent) => {
      if (!event.key || event.key.startsWith("notlify:editor-draft:")) setDrafts(listDrafts(user.id));
    };
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, [user]);
  const location = useLocation();
  const [tour, setTour] = useState(() => Boolean(location.state?.welcome && user && !localStorage.getItem("app:welcomed:" + user.id)));
  const { data: notes = [], isLoading } = useNotes();
  const { data: folders = [], isLoading: loadingFolders } = useFolders();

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
  const displayName = accountDisplayName(user);
  const latestNote = recentNotes[0];
  const notePreview = latestNote?.content
    ?.replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return (
    <main className="min-h-svh px-4 pb-28 pt-19 md:px-6 md:pt-20 min-[1101px]:pb-12 xl:px-10">
      <div className="mb-5 sm:mb-8">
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

      <nav aria-label="Quick capture" className="mb-5 grid grid-cols-2 gap-2 sm:hidden">
        <Link to="/create" className="flex min-h-14 items-center gap-2 rounded-xl bg-[var(--app-focus)] px-3 text-sm font-semibold text-[var(--app-surface)]"><PenLine size={19} />Write a note</Link>
        <Link to="/sketch" className="flex min-h-14 items-center gap-2 rounded-xl bg-[var(--app-focus-soft)] px-3 text-sm font-semibold text-[var(--app-focus)]"><Pencil size={19} />Sketch</Link>
      </nav>
      {drafts.length > 0 && <section aria-label="Drafts" className="mb-5">
        <h2 className="mb-2 text-base font-semibold">Drafts</h2>
        {drafts.map(draft => <Link key={draft.key} to={draft.href} className="flex min-h-11 items-center justify-between gap-2 border-b border-[var(--app-rule)] py-2">
          <span className="truncate">{draft.title}</span><span className="text-sm text-[var(--app-focus)]">Resume</span>
        </Link>)}
      </section>}
      {isLoading ? <LoadingSkeleton shape="feature" label="Loading featured note" className="mb-6 sm:mb-10" /> : <section className="relative isolate mb-6 overflow-hidden rounded-l-md rounded-r-[20px] bg-ink text-paper shadow-[inset_6px_0_#30313a,inset_8px_0_#101118,0_3px_0_var(--app-control)] sm:mb-10">
        <div aria-hidden="true" className="pointer-events-none absolute top-0 right-0 -z-10 h-15 w-24 overflow-hidden rounded-bl-2xl bg-[#ddf2e6] sm:inset-y-0 sm:h-auto sm:w-1/3 sm:rounded-none">
          <BookStack className="absolute top-1/2 left-1/2 h-auto w-13 -translate-1/2 sm:w-3/4" rotate={-8} />
          <YellowPencil className="absolute right-1 bottom-1 size-6 sm:size-14" rotate={15} />
        </div>
        <div className="w-full p-[clamp(1.25rem,3vw,2.5rem)] sm:w-2/3">
          {latestNote && <p className="flex items-center gap-2 text-xs font-semibold tracking-widest text-emerald-200 uppercase"><PenLine size={15} />Continue writing</p>}
          <h2 className="mb-4 line-clamp-2 text-[clamp(1.9rem,4vw,3.6rem)] leading-[1.05] font-medium tracking-tight wrap-anywhere sm:my-4">{latestNote?.title || (latestNote ? "Untitled note" : "Start a fresh page.")}</h2>
          {notePreview && <p className="mb-6 truncate text-zinc-300">{notePreview}</p>}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <button className={primaryButton + " inline-flex min-h-11 items-center gap-3 px-5 text-sm"} onClick={() => navigate(latestNote ? `/notes/${latestNote.id}` : "/create")}>
              {latestNote ? "Resume note" : "Create a note"} <ArrowRight size={16} />
            </button>
            {!latestNote && <Link to="/folders" className="inline-flex min-h-11 items-center gap-2 text-sm underline underline-offset-4"><OpenBook size={20} />Create a folder</Link>}
          </div>
        </div>
      </section>}

      <div className="mb-4 flex items-center gap-5">
        <Link to="/welcome" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--app-focus)]"><OpenBook size={21}/>Welcome tour</Link>
      </div>
      {tour && <WorkspaceDialog title="Welcome" isOpen className="inset-y-0! my-auto h-fit max-h-[calc(100dvh-2rem)]! w-[min(56rem,calc(100%-2rem))]! backdrop:backdrop-blur-sm" onClose={() => {
        if (user) localStorage.setItem("app:welcomed:" + user.id, "true");
        setTour(false);
      }}><Suspense fallback={<LoadingSkeleton shape="feature" label="Loading welcome tour" />}><WelcomeTour onClose={() => setTour(false)}/></Suspense></WorkspaceDialog>}

      {(isLoading || recentNotes.length > 0) && <SectionHeader label="Recent notes" to="/notes" />}

      {isLoading ? (
        <LoadingSkeleton label="Loading recent notes" shape="cards" />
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
          className={`mb-10 grid grid-cols-2 sm:flex sm:flex-wrap ${compactMode ? "gap-1.5" : "gap-3"}`}
        >
          {loadingFolders ? <LoadingSkeleton label="Loading recent folders" shape="folders" className="col-span-full w-full" /> : recentFolders.length === 0 ? (
            <Link to="/folders" className="col-span-full flex items-center gap-4 rounded-xl border border-dashed border-[var(--app-control)] px-4 py-3 hover:bg-[var(--app-raised)]">
              <BookStack aria-hidden="true" size={48} rotate={-5} />
              <span className="text-sm font-medium">Create your first folder</span>
            </Link>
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

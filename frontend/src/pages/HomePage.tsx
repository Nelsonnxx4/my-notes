import LoadingSkeleton from "@/components/LoadingSkeleton";
import EmptyStateArt from "@/components/EmptyStateArt";
import { BookStack, OpenBook, YellowPencil } from "trazo-stickers";
import { primaryButton } from "@/styles/buttons";
import ForwardArrow from "@/components/ForwardArrow";
import { PenLine, Pencil } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { lazy, Suspense, useState } from "react";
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
import DraftList from "@/components/DraftList";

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
      View all<span className="sr-only"> {label.toLowerCase()}</span> <ForwardArrow size={13} />
    </Link>
  </div>
);

const HomePage: React.FC = () => {
  const { clearFilters } = useNoteFilters();
  const { user } = useAuth();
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
    <main className="mobile-workspace-page @container min-h-svh px-3 pb-28 pt-18 min-[375px]:px-4 md:px-6 md:pt-20 min-[1101px]:pb-12 xl:px-10">
      <div className="mb-5 sm:mb-8">
        <p className="mb-1 text-sm text-[var(--app-muted)]">
          {now.toLocaleDateString(undefined, {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </p>
        <h1 className="text-[clamp(1.4rem,7cqi,2.5rem)] leading-[1.12] font-medium tracking-tight wrap-anywhere text-[var(--app-text)]">
          {greeting}, {displayName}
        </h1>
      </div>

      <nav aria-label="Quick capture" className="mb-5 grid grid-cols-[1.2fr_1fr] gap-2 sm:hidden">
        <Link to="/create" className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[var(--app-focus)] px-1.5 text-sm font-semibold text-[var(--app-surface)]"><PenLine className="size-4 shrink-0" />Write a note</Link>
        <Link to="/sketch" className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[var(--app-focus-soft)] px-1.5 text-sm font-semibold text-[var(--app-focus)]"><Pencil className="size-4 shrink-0" />Sketch</Link>
      </nav>
      {user && <DraftList key={user.id} userId={user.id} />}
      {isLoading ? <LoadingSkeleton shape="feature" label="Loading featured note" className="mb-6 sm:mb-10" /> : <section className="notebook-cover mb-6 grid grid-cols-[minmax(0,1fr)_clamp(3.25rem,17cqi,5rem)] overflow-hidden rounded-l-md rounded-r-[20px] text-white sm:mb-10 sm:grid-cols-[2fr_1fr]">
        <div aria-hidden="true" className="notebook-endpaper pointer-events-none relative col-start-2 row-start-1 h-14 overflow-hidden rounded-bl-2xl bg-[#ddf2e6] sm:row-span-2 sm:h-auto sm:rounded-none">
          {latestNote ? <>
            <BookStack className="absolute top-1/2 left-1/2 h-auto w-13 -translate-1/2 sm:w-[min(72%,13rem)]" rotate={-8} />
            <YellowPencil className="absolute right-1 bottom-1 hidden size-14 sm:block" rotate={15} />
          </> : <div className="absolute inset-0 grid place-items-center"><EmptyStateArt scene="notes" /></div>}
        </div>
        <div className="col-start-1 row-start-1 min-w-0 pt-4 pr-2 pl-4 sm:px-[clamp(1.5rem,3cqi,2.5rem)] sm:pt-6">
          {latestNote && <p className="flex items-center gap-2 text-sm font-medium text-emerald-100"><PenLine size={15} />Continue writing</p>}
          <h2 className="notebook-title line-clamp-2 text-[clamp(1.35rem,7cqi,3.6rem)] leading-[1.1] font-medium tracking-tight wrap-anywhere sm:my-2">{latestNote?.title || (latestNote ? "Untitled note" : "Start a fresh page.")}</h2>
          {notePreview && <p className="mt-2 truncate text-sm text-emerald-50">{notePreview}</p>}
        </div>
          <div className="col-span-full row-start-2 flex flex-wrap items-center gap-x-4 gap-y-1 p-4 sm:col-span-1 sm:px-[clamp(1.5rem,3cqi,2.5rem)] sm:pb-6">
            <Link className={primaryButton + " resume-link inline-flex min-h-11 items-center gap-3 px-5 text-sm"} to={latestNote ? `/notes/${latestNote.id}` : "/create"}>
              {latestNote ? "Resume note" : "Create a note"}
              <ForwardArrow />
            </Link>
            {!latestNote && <Link to="/folders" className="inline-flex min-h-11 items-center gap-2 text-sm underline underline-offset-4"><OpenBook size={20} />Create a folder</Link>}
          </div>
      </section>}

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
          className={`mb-10 grid grid-cols-1 @[19rem]:grid-cols-2 sm:flex sm:flex-wrap ${compactMode ? "gap-1.5" : "gap-3"}`}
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
      <div className="flex items-center border-t border-[var(--app-border)] pt-2">
        <Link to="/welcome" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--app-focus)]"><OpenBook size={21}/>Welcome tour</Link>
      </div>
    </main>
  );
};

export default HomePage;

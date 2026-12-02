import { useLocation } from "react-router-dom";
import { Grid3x2Icon, LayoutGridIcon, SearchIcon } from "lucide-react";

import AccountMenu from "./navigation/AccountMenu";
import SyncStatus from "@/components/SyncStatus";
import { useAppearance } from "@/contexts/AppearanceContext";
import useMediaQuery from "@/hooks/useMediaQuery";
import NotesSearch from "@/components/notes/NotesSearch";
import BrandMark from "@/components/BrandMark";
import { openCommandPalette } from "@/lib/appEvents";

const routeLabels: Record<string, string> = {
  "/home": "Home",
  "/notes": "All notes",
  "/favorites": "Favourites",
  "/archive": "Archive",
  "/folders": "Folders",
  "/tags": "Tags",
  "/create": "New note",
  "/settings": "Settings",
  "/tasks": "Tasks",
  "/templates": "Templates",
  "/sketch": "Sketch",
  "/welcome": "Welcome",
};

const Header = () => {
  const location = useLocation();
  const desktop = useMediaQuery("(min-width: 1101px)");
  const { gridLayout, setGridLayout } = useAppearance();
  const pageLabel = routeLabels[location.pathname] ?? "Notes";
  const library = location.pathname === "/notes";
  const showGrid = ["/notes", "/favorites", "/archive", "/home"].includes(location.pathname);
  return (
    <header className="bg-[var(--app-surface)] fixed inset-x-0 top-0 z-50 border-b border-[var(--app-border)] pt-[env(safe-area-inset-top)] min-[1101px]:left-60">
      <div className="hidden h-14 items-center gap-3 px-6 min-[1101px]:flex">
        <span className="w-24 text-sm font-medium text-[var(--app-text)]">{pageLabel}</span>
        {desktop && library && <NotesSearch />}
        {showGrid && <div className="flex h-8 items-center rounded-[var(--app-radius-control)] border border-[var(--app-control)] bg-[var(--app-surface)] p-0.5">
          <button
            aria-label="Comfortable grid"
            aria-pressed={gridLayout === "comfortable"}
            className={`grid h-6 w-7 place-items-center rounded-[4px] ${gridLayout === "comfortable" ? "bg-[var(--app-active)] text-[var(--app-text)]" : "text-[var(--app-muted)]"}`}
            type="button"
            onClick={() => setGridLayout("comfortable")}
          >
            <LayoutGridIcon size={15} strokeWidth={1.6} />
          </button>
          <button
            aria-label="Compact grid"
            aria-pressed={gridLayout === "compact"}
            className={`grid h-6 w-7 place-items-center rounded-[4px] ${gridLayout === "compact" ? "bg-[var(--app-active)] text-[var(--app-text)]" : "text-[var(--app-muted)]"}`}
            type="button"
            onClick={() => setGridLayout("compact")}
          >
            <Grid3x2Icon size={15} strokeWidth={1.6} />
          </button>
        </div>}
        <div className="ml-auto"><SyncStatus /></div>
      </div>

      <div className="flex h-14 items-center gap-1.5 pl-[max(.75rem,env(safe-area-inset-left))] pr-[max(.5rem,env(safe-area-inset-right))] min-[1101px]:hidden">
        <span className="flex min-w-0 flex-1 items-center gap-1.5 text-sm font-semibold text-[var(--app-text)]">
          <BrandMark className="size-6 shrink-0" />
          <span className="truncate">{pageLabel}</span>
        </span>
        <SyncStatus />
        <button
          aria-label="Open command palette"
          className="grid size-11 shrink-0 place-items-center rounded-[var(--app-radius-control)] border border-[var(--app-control)] bg-[var(--app-surface)] text-[var(--app-muted)]"
          type="button"
          onClick={openCommandPalette}
        >
          <SearchIcon size={16} strokeWidth={1.6} />
        </button>
        <AccountMenu compact />
      </div>
    </header>
  );
};

export default Header;

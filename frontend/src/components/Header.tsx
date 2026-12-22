import { useLocation } from "react-router-dom";
import { Grid3x2Icon, LayoutGridIcon, SearchIcon } from "lucide-react";

import AccountMenu from "./navigation/AccountMenu";
import SyncStatus from "@/components/SyncStatus";
import { useAppearance } from "@/contexts/AppearanceContext";
import useMediaQuery from "@/hooks/useMediaQuery";
import NotesSearch from "@/components/notes/NotesSearch";
import BrandMark from "@/components/BrandMark";
import { openCommandPalette } from "@/lib/appEvents";

const Header = () => {
  const location = useLocation();
  const desktop = useMediaQuery("(min-width: 1101px)");
  const { gridLayout, setGridLayout, mobileNavPosition } = useAppearance();
  const library = location.pathname === "/notes";
  const showGrid = ["/notes", "/favorites", "/archive", "/home"].includes(location.pathname);
  return (
    <header className="bg-[var(--app-surface)] fixed inset-x-0 top-0 z-50 border-b border-[var(--app-border)] pt-[env(safe-area-inset-top)] min-[1101px]:left-60">
      <div className="hidden h-14 items-center gap-3 px-6 min-[1101px]:flex">
        {desktop && library && <NotesSearch />}
        {showGrid && <div role="group" aria-label="Note grid density" data-density={gridLayout} className="grid-density">
          <button
            aria-label="Comfortable grid"
            aria-pressed={gridLayout === "comfortable"}
            className="grid-density-button"
            type="button"
            onClick={() => setGridLayout("comfortable")}
          >
            <LayoutGridIcon size={15} strokeWidth={1.6} />
          </button>
          <button
            aria-label="Compact grid"
            aria-pressed={gridLayout === "compact"}
            className="grid-density-button"
            type="button"
            onClick={() => setGridLayout("compact")}
          >
            <Grid3x2Icon size={15} strokeWidth={1.6} />
          </button>
        </div>}
        <div className="ml-auto"><SyncStatus /></div>
      </div>

      <div className="flex h-14 items-center gap-1.5 pl-[max(.75rem,env(safe-area-inset-left))] pr-[max(.5rem,env(safe-area-inset-right))] min-[1101px]:hidden">
        <BrandMark className="mr-auto size-6 shrink-0" />
        <button
          aria-label="Open command palette"
          className="grid size-11 shrink-0 place-items-center rounded-[var(--app-radius-control)] text-[var(--app-muted)] hover:bg-[var(--app-raised)]"
          type="button"
          onClick={openCommandPalette}
        >
          <SearchIcon size={16} strokeWidth={1.6} />
        </button>
        {mobileNavPosition === "bottom" && <AccountMenu compact />}
        <SyncStatus />
      </div>
    </header>
  );
};

export default Header;

import { useLocation } from "react-router-dom";
import { Select, SelectItem } from "@heroui/react";
import { ChevronDown, FilterIcon, Grid3x2Icon, LayoutGridIcon, SearchIcon, X } from "lucide-react";

import AccountMenu from "./navigation/AccountMenu";
import SyncStatus from "@/components/SyncStatus";
import { useAppearance } from "@/contexts/AppearanceContext";
import { useNoteFilters } from "@/contexts/NoteFiltersContext";
import { useTags } from "@/hooks/useTags";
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

const pinnedKey = "__pinned__";
const tagPrefix = "tag:";
type FilterItem = { key: string; label: string };

export default function Header() {
  const location = useLocation();
  const { search, setSearch, filters, setFilters } = useNoteFilters();
  const { gridLayout, setGridLayout } = useAppearance();
  const { data: tags = [] } = useTags();
  const pageLabel = routeLabels[location.pathname] ?? "Notes";
  const library = location.pathname === "/notes";
  const showGrid = ["/notes", "/favorites", "/archive", "/home"].includes(location.pathname);
  const filterItems: FilterItem[] = [
    { key: pinnedKey, label: "Pinned" },
    ...tags.map((tag) => ({ key: `${tagPrefix}${tag.id}`, label: tag.name })),
  ];
  const selectedKeys = new Set<string>([
    ...(filters.pinned ? [pinnedKey] : []),
    ...(filters.tagId !== undefined ? [`${tagPrefix}${filters.tagId}`] : []),
  ]);
  const hasActiveFilters = Boolean(filters.pinned || filters.tagId !== undefined);

  function handleFilterChange(keys: "all" | Set<React.Key>) {
    if (keys === "all") return;
    const pinned = keys.has(pinnedKey);
    const tagKey = [...keys].find((key) => String(key).startsWith(tagPrefix));
    setFilters({
      pinned: pinned || undefined,
      tagId: tagKey ? Number(String(tagKey).replace(tagPrefix, "")) : undefined,
    });
  }

  const filter = (
    <Select
      aria-label="Filter notes"
      className="w-36"
      classNames={{
        trigger: `h-8 min-h-8 rounded-[var(--app-radius-control)] border px-2 shadow-none ${
          hasActiveFilters
            ? "border-[var(--app-text)] bg-[var(--app-active)]"
            : "border-[var(--app-control)] bg-[var(--app-surface)]"
        }`,
        value: "text-xs text-[var(--app-muted)]",
        popoverContent: "rounded-[var(--app-radius-card)] border border-[var(--app-border)] shadow-sm",
      }}
      items={filterItems}
      placeholder="Filter"
      selectedKeys={selectedKeys}
      selectionMode="multiple"
      selectorIcon={<ChevronDown size={14} strokeWidth={1.6} />}
      startContent={<FilterIcon className="text-[var(--app-muted)]" size={14} strokeWidth={1.6} />}
      onSelectionChange={handleFilterChange}
    >
      {(item) => <SelectItem key={item.key}>{item.label}</SelectItem>}
    </Select>
  );

  return (
    <header className="bg-[var(--app-surface)] [@media(prefers-reduced-transparency:no-preference)_and_(prefers-contrast:no-preference)]:supports-backdrop-filter:bg-[color-mix(in_srgb,var(--app-surface)_90%,transparent)] [@media(prefers-reduced-transparency:no-preference)_and_(prefers-contrast:no-preference)]:backdrop-blur-lg fixed inset-x-0 top-0 z-50 border-b border-[var(--app-border)] pt-[env(safe-area-inset-top)] min-[1101px]:left-60">
      <div className="hidden h-14 items-center gap-3 px-6 min-[1101px]:flex">
        <span className="w-24 text-sm font-medium text-[var(--app-text)]">{pageLabel}</span>
        {library && <div className="flex h-8 max-w-md flex-1 items-center rounded-[var(--app-radius-control)] bg-[var(--app-raised)] px-2.5 focus-within:bg-[var(--app-focus-soft)]">
          <SearchIcon className="shrink-0 text-[var(--app-muted)]" size={15} strokeWidth={1.6} />
          <input
            aria-label="Search notes"
            className="min-w-0 flex-1 bg-transparent px-2 text-sm caret-[var(--app-focus)] focus-visible:outline-none! placeholder:text-[var(--app-faint)]"
            placeholder="Search notes"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {search && (
            <button aria-label="Clear search" className="text-[var(--app-muted)]" type="button" onClick={() => setSearch("")}>
              <X size={14} strokeWidth={1.6} />
            </button>
          )}
        </div>}
        {library && filter}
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

      <div className="flex h-14 items-center gap-2 px-4 min-[1101px]:hidden">
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--app-text)]">{pageLabel}</span>
        <SyncStatus />
        <button
          aria-label="Open command palette"
          className="grid h-9 w-9 place-items-center rounded-[var(--app-radius-control)] border border-[var(--app-control)] bg-[var(--app-surface)] text-[var(--app-muted)]"
          type="button"
          onClick={openCommandPalette}
        >
          <SearchIcon size={16} strokeWidth={1.6} />
        </button>
        <AccountMenu compact />
      </div>
    </header>
  );
}

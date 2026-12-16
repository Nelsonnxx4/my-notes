import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, FilterIcon, SearchIcon, X } from "lucide-react";

import { useNoteFilters } from "@/contexts/NoteFiltersContext";
import { useTags } from "@/hooks/useTags";

const NotesSearch = () => {
  const { search, setSearch, filters, setFilters } = useNoteFilters();
  const [open, setOpen] = useState(false);
  const filterId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const closeFilter = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  const pinned = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    pinned.current?.focus();
    const outside = (event: PointerEvent) => {
      if (!panel.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) closeFilter();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const searchInput = useRef<HTMLInputElement>(null);
  const { data: tags = [], isLoading: tagsLoading } = useTags(open);
  const filterCount = Number(Boolean(filters.pinned)) + Number(filters.tagId !== undefined);

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 min-[1101px]:max-w-[38rem]">
      <div className="flex h-11 min-w-0 flex-1 items-center rounded-[var(--app-radius-control)] border border-[var(--app-control)] bg-[var(--app-surface)] pl-3 pr-1 focus-within:bg-[var(--app-focus-soft)] min-[1101px]:h-8 min-[1101px]:border-transparent min-[1101px]:bg-[var(--app-raised)]">
        <SearchIcon className="shrink-0 text-[var(--app-muted)]" size={15} strokeWidth={1.6} />
        <input
          ref={searchInput}
          aria-label="Search notes"
          className="min-w-0 flex-1 bg-transparent px-2 text-base caret-[var(--app-focus)] focus-visible:outline-none! placeholder:text-[var(--app-faint)] min-[1101px]:text-sm [&::-webkit-search-cancel-button]:hidden"
          placeholder="Search notes"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        {search && (
          <button aria-label="Clear search" className="grid size-10 shrink-0 place-items-center rounded-md text-[var(--app-muted)] min-[1101px]:size-6" type="button" onClick={() => {
            searchInput.current?.focus();
            setSearch("");
          }}>
            <X size={14} strokeWidth={1.6} />
          </button>
        )}
      </div>
      <div ref={panel} className="relative">
        <button
          ref={trigger}
          aria-controls={open ? filterId : undefined}
          aria-label={filterCount ? `Filter notes, ${filterCount} active` : "Filter notes"}
          aria-expanded={open}
          aria-haspopup="dialog"
          className={`flex h-11 shrink-0 items-center gap-1.5 rounded-[var(--app-radius-control)] border px-3 text-sm font-medium transition-colors hover:bg-[var(--app-focus-soft)] hover:text-[var(--app-focus)] min-[1101px]:h-8 ${
            filterCount ? "border-[var(--app-focus)] bg-[var(--app-focus-soft)] text-[var(--app-focus)]"
              : "border-[var(--app-control)] bg-[var(--app-surface)] text-[var(--app-muted)]"
          }`}
          type="button"
          onClick={() => setOpen(!open)}
        >
          <FilterIcon aria-hidden="true" size={15} strokeWidth={1.6} />
          Filter {filterCount > 0 && <span aria-hidden="true">{filterCount}</span>}
          <ChevronDown aria-hidden="true" size={15} className={"hidden min-[420px]:block " + (open ? "rotate-180" : "")} />
        </button>
        {open && <div id={filterId} role="dialog" aria-label="Filter notes" className="absolute right-0 top-full z-50 mt-2 w-[min(18rem,calc(100vw-2rem))] rounded-xl border border-[var(--app-control)] bg-[var(--app-surface)] text-[var(--app-text)] shadow-xl">
          <div className="grid gap-3 p-4">
            <div className="flex items-center justify-between">
              <p aria-hidden="true" className="font-semibold">Filter notes</p>
              <button aria-label="Close filters" className="grid size-11 place-items-center rounded-lg hover:bg-[var(--app-raised)]" type="button" onClick={closeFilter}>
                <X aria-hidden="true" size={18} />
              </button>
            </div>
            <label className="flex min-h-11 items-center gap-3 rounded-lg bg-[var(--app-raised)] px-3 text-sm">
              <input ref={pinned} type="checkbox" checked={Boolean(filters.pinned)} className="size-4 accent-[var(--app-focus)]" onChange={(event) => setFilters({ ...filters, pinned: event.target.checked || undefined })} />
              Pinned
            </label>
            <label className="grid min-w-0 gap-1.5 text-sm">
              Tag
              <select
                className="min-h-11 w-full min-w-0 rounded-lg border border-[var(--app-control)] bg-[var(--app-surface)] px-3 text-base"
                disabled={tagsLoading}
                value={filters.tagId ?? ""}
                onChange={(event) => setFilters({ ...filters, tagId: event.target.value ? Number(event.target.value) : undefined })}
              >
                <option value="">{tagsLoading ? "Loading tags…" : "All tags"}</option>
                {tags.map((tag) => <option key={tag.id} value={tag.id}>{tag.name}</option>)}
              </select>
            </label>
          </div>
        </div>}
      </div>
    </div>
  );
};

export default NotesSearch;

import { useEffect, useMemo, useRef, useState } from "react";
import {
  FilePlus2,
  FolderKanban,
  Keyboard,
  ListFilter,
  Settings,
  Wifi,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import WorkspaceDialog from "@/components/WorkspaceDialog";
import { useNotes } from "@/hooks/queries/useNotes";
import { useSyncStatus } from "@/contexts/SyncStatusContext";
import { listenForCommandPaletteOpen } from "@/lib/appEvents";
import { sanitizeNoteHtml } from "@/lib/sanitizeHtml";

const RESULT_BUTTON_CLASS = "flex min-h-11 w-full items-center gap-3 rounded-[var(--app-radius-control)] px-3 py-2 text-left";

interface PaletteItem {
  id: string;
  label: string;
  hint?: string;
  icon: React.ElementType;
  run: () => void;
}

function noteText(html: string | null) {
  const node = document.createElement("div");

  node.innerHTML = sanitizeNoteHtml(html ?? "");

  return node.textContent?.replace(/\s+/g, " ").trim() ?? "";
}

export default function CommandPalette() {
  const navigate = useNavigate();
  const { data: notes = [] } = useNotes();
  const { flush, state, pendingCount } = useSyncStatus();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const activeResultRef = useRef<HTMLButtonElement>(null);

  const commands = useMemo<PaletteItem[]>(
    () => [
      {
        id: "new-note",
        label: "Create a note",
        hint: "N",
        icon: FilePlus2,
        run: () => navigate("/create"),
      },
      {
        id: "all-notes",
        label: "Open all notes",
        icon: ListFilter,
        run: () => navigate("/notes"),
      },
      {
        id: "folders",
        label: "Organize folders",
        icon: FolderKanban,
        run: () => navigate("/folders"),
      },
      {
        id: "settings",
        label: "Open settings",
        icon: Settings,
        run: () => navigate("/settings"),
      },
      {
        id: "sync",
        label: pendingCount
          ? `Sync ${pendingCount} queued change${pendingCount === 1 ? "" : "s"}`
          : "Sync now",
        hint: state === "offline" ? "Offline" : undefined,
        icon: Wifi,
        run: () => void flush(),
      },
    ],
    [flush, navigate, pendingCount, state],
  );

  const items = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const matchingCommands = commands.filter((command) =>
      command.label.toLowerCase().includes(normalizedQuery),
    );
    const matchingNotes = notes
      .filter((note) => {
        if (!normalizedQuery) return false;

        return `${note.title} ${noteText(note.content)}`
          .toLowerCase()
          .includes(normalizedQuery);
      })
      .slice(0, 6)
      .map<PaletteItem>((note) => ({
        id: `note-${note.id}`,
        label: note.title || "Untitled note",
        hint: noteText(note.content).slice(0, 58),
        icon: Keyboard,
        run: () => navigate(`/notes/${note.id}`),
      }));

    return [...matchingCommands, ...matchingNotes];
  }, [commands, navigate, notes, query]);

  const close = () => {
    setIsOpen(false);
    setQuery("");
    setActiveIndex(0);
  };

  useEffect(() => {
    const stopListening = listenForCommandPaletteOpen(() => setIsOpen(true));
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setQuery("");
        setActiveIndex(0);
        setIsOpen((open) => !open);
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "n") {
        event.preventDefault();
        navigate("/create");
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      stopListening();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [navigate]);

  useEffect(() => {
    if (isOpen) activeResultRef.current?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, isOpen]);

  const activeItem = items[activeIndex];
  const listboxId = "command-palette-results";

  const select = (item: PaletteItem) => {
    close();
    item.run();
  };

  return (
    <WorkspaceDialog
      initialFocusRef={inputRef}
      isOpen={isOpen}
      onClose={close}
      title="Command palette"
    >
      <div className="flex items-center gap-2 border-b border-[var(--app-border)] px-3">
        <label className="sr-only" htmlFor="command-search">
          Search commands and notes
        </label>
        <input
          ref={inputRef}
          aria-activedescendant={activeItem ? listboxId + "-" + activeItem.id : undefined}
          aria-autocomplete="list"
          aria-controls={listboxId}
          aria-expanded={isOpen}
          className="h-12 min-w-0 flex-1 bg-transparent px-2 text-sm text-[var(--app-text)] placeholder:text-[var(--app-faint)]"
          id="command-search"
          placeholder="Search notes or run a command"
          role="combobox"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActiveIndex((index) => Math.min(index + 1, Math.max(items.length - 1, 0)));
            }
            if (event.key === "ArrowUp") {
              event.preventDefault();
              setActiveIndex((index) => Math.max(index - 1, 0));
            }
            if (event.key === "Enter" && activeItem) {
              event.preventDefault();
              select(activeItem);
            }
          }}
        />
        <button
          aria-label="Close command palette"
          className="grid size-10 shrink-0 place-items-center rounded-[var(--app-radius-control)] hover:bg-[var(--app-raised)]"
          type="button"
          onClick={close}
        >
          <X aria-hidden="true" size={17} />
        </button>
      </div>
      <div
        aria-label="Commands and notes"
        className="max-h-[52vh] overflow-y-auto p-2"
        id={listboxId}
        role="listbox"
      >
        {items.map((item, index) => {
          const Icon = item.icon;
          const isActive = index === activeIndex;

          return (
            <button
              key={item.id}
              ref={isActive ? activeResultRef : undefined}
              aria-selected={isActive}
              className={RESULT_BUTTON_CLASS + (isActive ? " bg-[var(--app-active)]" : "")}
              id={listboxId + "-" + item.id}
              role="option"
              tabIndex={-1}
              type="button"
              onClick={() => select(item)}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActiveIndex(index)}
            >
              <Icon
                aria-hidden="true"
                className="shrink-0 text-[var(--app-muted)]"
                size={16}
                strokeWidth={1.6}
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{item.label}</span>
                {item.hint && (
                  <span className="block truncate text-xs text-[var(--app-muted)]">{item.hint}</span>
                )}
              </span>
            </button>
          );
        })}
      </div>
      {items.length === 0 && (
        <p className="px-5 pb-5 text-sm text-[var(--app-muted)]" role="status">
          No matching notes or commands.
        </p>
      )}
      <div aria-hidden="true" className="flex flex-wrap gap-x-4 gap-y-1 border-t border-[var(--app-rule)] px-4 py-2.5 text-xs text-[var(--app-muted)]">
        <span>? ? to move</span>
        <span>Enter to open</span>
        <span>Esc to close</span>
      </div>
    </WorkspaceDialog>
  );
}

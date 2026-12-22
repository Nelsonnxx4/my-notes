import EmptyStateArt from "@/components/EmptyStateArt";
import LoadingSkeleton from "@/components/LoadingSkeleton";
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Plus, Search, Tag, X } from "lucide-react";
import { Hashtag } from "trazo-stickers";
import { useTags, useCreateTag, useDeleteTag } from "@/hooks/useTags";
import { useAuth } from "@/contexts/AuthContext";
import { useNoteFilters } from "@/contexts/NoteFiltersContext";
import WorkspaceDialog from "@/components/WorkspaceDialog";
import { primaryButton, secondaryButton } from "@/styles/buttons";

const colours = [
  ["Mint", "bg-emerald-200"],
  ["Sky", "bg-sky-200"],
  ["Honey", "bg-amber-200"],
  ["Peach", "bg-orange-200"],
  ["Rose", "bg-rose-200"],
  ["Lilac", "bg-violet-200"],
  ["Slate", "bg-slate-200"],
  ["Lime", "bg-lime-200"],
] as const;
type TagStyle = { colour: number; parent: number | null };

const TagsPage = () => {
  const { data: tags = [], isLoading, isError } = useTags();
  const create = useCreateTag();
  const remove = useDeleteTag();
  const { user } = useAuth();
  const styleKey = "app:tag-styles:" + user?.id;
  const [styles, setStyles] = useState<Record<number, TagStyle>>(() => {
    try {
      return JSON.parse(localStorage.getItem(styleKey) ?? "{}") ?? {};
    } catch {
      return {};
    }
  });
  const { setSearch: setNoteSearch, setFilters } = useNoteFilters();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [parent, setParent] = useState("");
  const [colour, setColour] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const add = () => {
    if (!name.trim() || create.isPending) return;
    create.mutate(name.trim(), {
      onSuccess: (tag) => {
        const next = {
          ...styles,
          [tag.id]: { colour, parent: parent ? Number(parent) : null },
        };
        setStyles(next);
        localStorage.setItem(styleKey, JSON.stringify(next));
        setOpen(false);
      },
    });
  };
  const visible = tags.filter((t) =>
    t.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <main className="mobile-workspace-page mx-auto max-w-7xl px-4 pt-20 pb-28 md:px-8">
      <div className="mb-5 flex items-center gap-3">
        <Hashtag size={36} />
        <h1 className="mobile-page-title text-4xl font-medium tracking-tight">Tags</h1>
      </div>
      <div className="mb-5 flex items-center gap-2">
        <label className="flex min-h-11 min-w-0 max-w-sm flex-1 items-center gap-2 rounded-lg bg-[var(--app-raised)] px-3 focus-within:bg-[var(--app-focus-soft)]">
          <Search size={16} />
          <input
            type="search"
            aria-label="Search tags"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tags"
            className="min-w-0 flex-1 bg-transparent text-sm focus-visible:outline-none!"
          />
        </label>
        <button
          onClick={() => {
            create.reset();
            setName("");
            setParent("");
            setColour(0);
            setOpen(true);
          }}
          className={
            primaryButton + " flex min-h-11 items-center gap-1 px-4 text-sm"
          }
        >
          <Plus size={16} />
          New tag
        </button>
      </div>
      {isError ? (
        <p role="alert">Could not load your tags.</p>
      ) : isLoading ? (
        <LoadingSkeleton label="Loading tags" shape="rows" />
      ) : (
        !visible.length && (
          <div className="empty-collection"><EmptyStateArt scene="tags" />
            <h2>{search
              ? "No matching tags."
              : "Create a tag to group notes by topic."}</h2>
          </div>
        )
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((t) => {
          const style = styles[t.id];
          const parentTag = tags.find((p) => p.id === style?.parent);
          return (
            <article
              key={t.id}
              className="flex items-center gap-2 rounded-xl bg-[var(--app-surface)] p-1.5 lg:border lg:border-[var(--app-border)] lg:p-2"
            >
              <button
                onClick={() => {
                  setNoteSearch("");
                  setFilters({ tagId: t.id });
                  navigate("/notes");
                }}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-2 text-left hover:bg-[var(--app-raised)]"
              >
                <span
                  className={
                    "grid size-10 shrink-0 place-items-center rounded-xl text-ink " +
                    colours[style?.colour ?? t.id % colours.length][1]
                  }
                >
                  <Tag size={17} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{t.name}</span>
                  <span className="block truncate text-xs text-[var(--app-muted)]">
                    {parentTag && parentTag.name + " · "}
                    {t.noteCount ?? 0} {t.noteCount === 1 ? "note" : "notes"}
                  </span>
                </span>
              </button>
              <button
                aria-label={"Delete tag " + t.name}
                disabled={remove.isPending}
                onClick={() => remove.mutate(t.id)}
                className="grid size-10 place-items-center rounded-lg text-[var(--app-muted)] hover:bg-[var(--app-danger-soft)]"
              >
                <X size={15} />
              </button>
            </article>
          );
        })}
      </div>
      {remove.isError && <p role="alert">Could not delete this tag.</p>}
      <WorkspaceDialog
        title="Create tag"
        isOpen={open}
        initialFocusRef={field}
        onClose={() => {
          if (!create.isPending) setOpen(false);
        }}
        className="max-w-sm"
      >
        <form
          className="space-y-5 p-6"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <div className="flex items-center justify-between">
            <p className="text-lg font-semibold">Create tag</p>
            <button
              type="button"
              aria-label="Close"
              disabled={create.isPending}
              onClick={() => setOpen(false)}
              className="grid size-9 place-items-center"
            >
              <X size={18} />
            </button>
          </div>
          <label className="block text-sm font-medium">
            Tag name
            <input
              ref={field}
              value={name}
              maxLength={50}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 block min-h-11 w-full rounded-lg border border-[var(--app-control)] bg-transparent px-3"
            />
          </label>
          <label className="block text-sm font-medium">
            Parent tag
            <select
              value={parent}
              onChange={(e) => setParent(e.target.value)}
              className="mt-1.5 block min-h-11 w-full rounded-lg bg-[var(--app-raised)] px-3"
            >
              <option value="">None</option>
              {tags.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Tag colour</legend>
            <div className="flex flex-wrap gap-2">
              {colours.map(([label, bg], i) => (
                <button
                  type="button"
                  key={label}
                  aria-label={label}
                  aria-pressed={colour === i}
                  onClick={() => setColour(i)}
                  className={
                    "grid size-8 place-items-center rounded-md text-ink " + bg
                  }
                >
                  {colour === i ? <Check size={15} /> : <Tag size={13} />}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-[var(--app-muted)]">
              Colours and parent tags are saved on this device.
            </p>
          </fieldset>
          {create.isError && (
            <p role="alert" className="text-sm text-[var(--app-negative)]">
              Could not create this tag. Check the name and try again.
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={create.isPending}
              className={secondaryButton + " min-h-10 px-3"}
              onClick={() => setOpen(false)}
            >
              Cancel
            </button>
            <button
              className={primaryButton + " min-h-10 px-4"}
              disabled={!name.trim() || create.isPending}
            >
              Create
            </button>
          </div>
        </form>
      </WorkspaceDialog>
    </main>
  );
};

export default TagsPage;

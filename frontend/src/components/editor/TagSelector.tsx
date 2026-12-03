import LoadingSkeleton from "@/components/LoadingSkeleton";
import { useRef, useState, type FormEvent } from "react";
import { Check, Tag as TagIcon, X } from "lucide-react";
import WorkspaceDialog from "@/components/WorkspaceDialog";
import { useCreateTag, useTags } from "@/hooks/useTags";
import { primaryButton, secondaryButton } from "@/styles/buttons";
import type { Tag } from "@/types";

interface Props {
  selected: number[];
  onChange: (ids: number[]) => void;
  attached?: Tag[];
}

const TagSelector = ({
  selected,
  onChange,
  attached = [],
}: Props) => {
  const { data: tags = [], isLoading, isError, refetch } = useTags();
  const create = useCreateTag();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const name = query.trim().replace(/^#/, "").trim();
  const matches = tags.filter((tag) =>
    tag.name.toLowerCase().includes(name.toLowerCase()),
  );
  const exact = matches.find(
    (tag) => tag.name.toLowerCase() === name.toLowerCase(),
  );
  const add = (tag: Tag) => {
    if (!selected.includes(tag.id)) onChange([...selected, tag.id]);
    setQuery("");
    input.current?.focus();
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name || create.isPending) return;
    if (exact) add(exact);
    else create.mutate(name, { onSuccess: add });
  };
  const close = () => {
    setOpen(false);
    setQuery("");
    create.reset();
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={
          secondaryButton +
          " inline-flex min-h-11 items-center gap-2 px-3 text-sm"
        }
      >
        <TagIcon size={16} />
        Add tag
      </button>
      {selected.map((id) => {
        const label =
          tags.find((tag) => tag.id === id)?.name ??
          attached.find((tag) => tag.id === id)?.name;
        if (!label) return null;
        return (
          <span
            key={id}
            className="inline-flex max-w-full items-center gap-1 rounded-full bg-[var(--app-focus-soft)] pl-3 text-xs font-medium text-[var(--app-focus)]"
          >
            <span className="truncate">#{label}</span>
            <button
              type="button"
              aria-label={"Remove tag " + label}
              onClick={() => onChange(selected.filter((value) => value !== id))}
              className="grid size-8 shrink-0 place-items-center rounded-full"
            >
              <X size={14} />
            </button>
          </span>
        );
      })}
      <WorkspaceDialog
        title="Note tags"
        initialFocusRef={input}
        isOpen={open}
        onClose={close}
        className="max-w-md"
      >
        <div className="space-y-4 p-5">
          <p className="text-lg font-semibold">Note tags</p>
          <form onSubmit={submit}>
            <label
              htmlFor="note-tag-name"
              className="mb-1 block text-sm font-medium"
            >
              Find or create a tag
            </label>
            <div className="flex gap-2">
              <input
                id="note-tag-name"
                ref={input}
                maxLength={50}
                readOnly={create.isPending}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  create.reset();
                }}
                className="min-h-11 min-w-0 flex-1 rounded-lg border border-[var(--app-control)] bg-transparent px-3"
              />
              <button
                type="submit"
                disabled={!name || create.isPending}
                className={primaryButton + " px-3 text-sm"}
              >
                {create.isPending ? "Adding…" : "Add"}
              </button>
            </div>
          </form>
          {create.isError && (
            <p role="alert" className="text-sm text-[var(--app-negative)]">
              Could not add the tag. Check your connection and try again.
            </p>
          )}
          {isError && (
            <button
              type="button"
              onClick={() => void refetch()}
              className="min-h-10 text-sm underline"
            >
              Retry loading tags
            </button>
          )}
          <div className="max-h-52 overflow-auto">
            {isLoading && <LoadingSkeleton shape="rows" label="Loading available tags" />}
            {matches.map((tag) => (
              <button
                type="button"
                key={tag.id}
                aria-pressed={selected.includes(tag.id)}
                disabled={create.isPending}
                className="flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-3 text-left text-sm hover:bg-[var(--app-raised)] aria-pressed:bg-[var(--app-focus-soft)]"
                onClick={() =>
                  onChange(
                    selected.includes(tag.id)
                      ? selected.filter((id) => id !== tag.id)
                      : [...selected, tag.id],
                  )
                }
              >
                <span className="truncate">{tag.name}</span>
                {selected.includes(tag.id) && <Check size={15} />}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between">
            <span role="status" className="text-sm text-[var(--app-muted)]">
              {selected.length} selected
            </span>
            <button
              type="button"
              onClick={close}
              className={secondaryButton + " min-h-11 px-4 text-sm"}
            >
              Done
            </button>
          </div>
        </div>
      </WorkspaceDialog>
    </div>
  );
};

export default TagSelector;

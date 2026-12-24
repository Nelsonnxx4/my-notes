import { noteFonts, readNoteDocument } from "@/lib/noteDocument";
import { SpiralNotebook } from "trazo-stickers";
import { useMemo } from "react";
import { Dropdown, DropdownItem, DropdownMenu, DropdownTrigger } from "@heroui/react";
import {
  Archive,
  ArchiveRestore,
  CheckSquare,
  Clock3,
  Square,
  MoreHorizontalIcon,
  Pencil,
  Pin,
  Star,
  StarOff,
  Trash2,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import {
  useDeleteNote,
  useArchiveNote,
  useUnarchiveNote,
} from "@/hooks/mutations/useNoteActions";
import { useToggleFavorite } from "@/hooks/useFavorites";
import { usePreferences } from "@/contexts/Preferences";
import type { Tag } from "@/types";
import { sanitizeNoteHtml } from "@/lib/sanitizeHtml";

interface NoteCardProps {
  noteId: string;
  title: string;
  content: string;
  color: string;
  tags?: Tag[];
  isPinned?: boolean;
  isFavorite: boolean;
  isArchived?: boolean;
  updatedAt?: string;
}

const timeAgo = (iso: string): string => {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60_000);

  if (minutes < 1) return "just now";
  if (minutes < 60) return minutes + "m ago";
  const hours = Math.floor(minutes / 60);

  if (hours < 24) return hours + "h ago";
  if (hours < 168) return Math.floor(hours / 24) + "d ago";
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

const readPreview = (content: string) => {
  const template = document.createElement("template");
  const { font, html } = readNoteDocument(content);
  const spaced = html.replace(/<\/(p|li|h[23]|div)>|<br\s*\/?>/gi, "$& ");
  template.innerHTML = sanitizeNoteHtml(spaced);
  const fragment = template.content;
  const first = fragment.firstElementChild;
  const tasks = first?.matches('ul[data-type="taskList"]')
    ? Array.from(first.children).slice(0, 2).map(item => ({
        label: item.textContent?.trim() || "Untitled task",
        checked: Boolean(item.querySelector("input[checked]")),
      }))
    : [];
  const sketch = fragment.querySelector<HTMLImageElement>('img[alt="Sketch"][src^="data:image/"]')?.getAttribute("src");
  return { font, tasks, sketch, text: fragment.textContent?.replace(/\s+/g, " ").trim() };
};

const NoteCard: React.FC<NoteCardProps> = ({
  noteId,
  title,
  content,
  color,
  tags,
  isPinned,
  isFavorite,
  isArchived = false,
  updatedAt,
}) => {
  const navigate = useNavigate();
  const { mutate: deleteNote } = useDeleteNote();
  const {prefs}=usePreferences();
  const { mutate: archiveNote } = useArchiveNote();
  const { mutate: unarchiveNote } = useUnarchiveNote();
  const { mutate: toggleFavorite } = useToggleFavorite();
  const notePath = "/notes/" + noteId;
  const noteTitle = title.trim() || "Untitled note";
  const tag = tags?.[0]?.name;
  const preview = useMemo(() => readPreview(content), [content]);
  const FavoriteAction = isFavorite ? StarOff : Star;
  const ArchiveAction = isArchived ? ArchiveRestore : Archive;

  return (
    <article
      className="relative h-full min-w-0 rounded-xl bg-[var(--app-surface)] lg:rounded-2xl lg:border lg:border-[var(--app-control)] lg:shadow-[0_2px_0_var(--app-border)] hover:shadow-md focus-within:border-[var(--app-focus)]"
      data-note-tone={color}
    >
      <div className="flex h-full flex-col rounded-2xl px-3 pb-2 pt-3 min-[420px]:px-4 sm:min-h-40 lg:min-h-52 lg:px-5 lg:pb-3 lg:pt-4">
        <span aria-hidden="true" className={`hidden h-9 w-12 items-center justify-center rounded-t-lg rounded-br-lg sm:inline-flex ${color}`}>
          <SpiralNotebook size={32} rotate={-7} />
        </span>
        <h3
          className={noteFonts[preview.font].className + " line-clamp-2 break-words pe-20 text-lg leading-tight font-semibold tracking-[-0.02em] text-[var(--app-text)] sm:mt-3 sm:pe-0 sm:text-2xl"}
        >
          <Link to={notePath} className="after:absolute after:inset-0 after:rounded-2xl">{noteTitle}</Link>
        </h3>
        <div className={noteFonts[preview.font].className + " my-2 text-sm leading-6 text-[var(--app-muted)] sm:my-3 sm:min-h-12 sm:bg-[repeating-linear-gradient(transparent_0_23px,var(--app-rule)_23px_24px)]"}>
          {preview.tasks.length ? preview.tasks.map((task, index) => {
            const Mark = task.checked ? CheckSquare : Square;
            return (
              <div key={index} className="flex items-center gap-2">
                <Mark aria-label={task.checked ? "Completed" : "Open task"} size={14} className="shrink-0" />
                <span className={task.checked ? "truncate line-through" : "truncate"}>{task.label}</span>
              </div>
            );
          }) : preview.sketch ? (
            <img src={preview.sketch} alt="Sketch preview" loading="lazy" className="h-24 w-full rounded-lg bg-white object-contain" />
          ) : <p className="line-clamp-2 break-words">{preview.text}</p>}
        </div>
        <div className="mt-auto flex min-h-7 items-center justify-between gap-2 text-xs text-[var(--app-muted)]">
          {updatedAt && (
            <time dateTime={updatedAt} title={new Date(updatedAt).toLocaleString()} className="flex shrink-0 items-center gap-1.5">
              <Clock3 aria-hidden="true" size={13} /><span className="sr-only">Updated </span>{timeAgo(updatedAt)}
            </time>
          )}
          {tag && <span className="truncate rounded-md bg-[var(--app-raised)] px-2 py-1">#{tag}</span>}
        </div>
      </div>
      <div className="absolute right-2.5 top-2 flex items-center gap-1 text-[var(--app-muted)]">
        {isPinned && <Pin aria-label="Pinned" size={14} strokeWidth={1.5} />}
        {isFavorite && <Star aria-label="Favourite" size={14} strokeWidth={1.5} />}
        <Dropdown
          classNames={{ content: "border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]" }}
          placement="bottom-end"
        >
          <DropdownTrigger>
            <button
              aria-label="Note options"
              className="grid size-11 place-items-center rounded-[var(--app-radius-control)] hover:bg-[var(--app-raised)]"
              type="button"
            >
              <MoreHorizontalIcon aria-hidden="true" size={18} strokeWidth={1.5} />
            </button>
          </DropdownTrigger>
          <DropdownMenu
            aria-label={"Actions for " + noteTitle}
            onAction={(key) => {
              switch (key) {
                case "edit":
                  navigate(notePath);
                  break;
                case "favorite":
                  toggleFavorite({ noteId, isFavorite });
                  break;
                case "archive":
                  if (isArchived) unarchiveNote(noteId);
                  else archiveNote(noteId);
                  break;
                case "delete":
                  if(!prefs.confirmDelete || window.confirm("Move this note to Trash?")) deleteNote(noteId);
                  break;
              }
            }}
          >
            <DropdownItem key="edit" startContent={<Pencil aria-hidden="true" size={15} />}>
              Edit
            </DropdownItem>
            <DropdownItem key="favorite" startContent={<FavoriteAction aria-hidden="true" size={15} />}>
              {isFavorite ? "Unfavorite" : "Favorite"}
            </DropdownItem>
            <DropdownItem key="archive" startContent={<ArchiveAction aria-hidden="true" size={15} />}>
              {isArchived ? "Unarchive" : "Archive"}
            </DropdownItem>
            <DropdownItem
              key="delete"
              className="text-[var(--app-negative)]"
              color="danger"
              startContent={<Trash2 aria-hidden="true" size={15} />}
            >
              Delete
            </DropdownItem>
          </DropdownMenu>
        </Dropdown>
      </div>
    </article>
  );
};

export default NoteCard;

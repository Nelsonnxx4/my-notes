import { useId } from "react";
import { Dropdown, DropdownItem, DropdownMenu, DropdownTrigger } from "@heroui/react";
import {
  Archive,
  ArchiveRestore,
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
import type { Tag } from "@/types";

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

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60_000);

  if (minutes < 1) return "just now";
  if (minutes < 60) return minutes + "m ago";
  const hours = Math.floor(minutes / 60);

  if (hours < 24) return hours + "h ago";
  return Math.floor(hours / 24) + "d ago";
}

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
  const titleId = useId();
  const navigate = useNavigate();
  const { mutate: deleteNote } = useDeleteNote();
  const { mutate: archiveNote } = useArchiveNote();
  const { mutate: unarchiveNote } = useUnarchiveNote();
  const { mutate: toggleFavorite } = useToggleFavorite();
  const notePath = "/notes/" + noteId;
  const noteTitle = title.trim() || "Untitled note";
  const tag = tags?.[0]?.name;
  const plainText = content.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const FavoriteAction = isFavorite ? StarOff : Star;
  const ArchiveAction = isArchived ? ArchiveRestore : Archive;

  return (
    <article
      className="relative min-w-0 rounded-[var(--app-radius-card)] border border-[var(--app-border)] bg-[var(--app-surface)] hover:border-[var(--app-control)]"
      data-note-tone={color}
    >
      <Link
        aria-labelledby={titleId}
        className="flex min-h-56 flex-col gap-3 rounded-[var(--app-radius-card)] p-4"
        to={notePath}
      >
        <p className="h-6 truncate pr-[5.5rem] text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--app-muted)]">
          {tag ? "#" + tag : "Note"}
        </p>
        <h3
          className="line-clamp-2 break-words text-lg font-semibold tracking-[-0.02em] text-[var(--app-text)]"
          id={titleId}
        >
          {noteTitle}
        </h3>
        <p className="line-clamp-3 break-words text-sm leading-6 text-[var(--app-muted)]">
          {plainText || "No preview yet."}
        </p>
        {updatedAt && (
          <time
            className="mt-auto border-t border-[var(--app-rule)] pt-3 text-xs text-[var(--app-muted)]"
            dateTime={updatedAt}
          >
            Updated {timeAgo(updatedAt)}
          </time>
        )}
      </Link>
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
              className="grid size-10 place-items-center rounded-[var(--app-radius-control)] hover:bg-[var(--app-raised)]"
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
                  deleteNote(noteId);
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

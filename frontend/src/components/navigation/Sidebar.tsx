import {
  ArchiveIcon,
  BookmarkIcon,
  FolderIcon,
  HomeIcon,
  PenIcon,
  PlusIcon,
  Search,
  TagIcon,
} from "lucide-react";
import { NavLink } from "react-router-dom";

import AccountMenu from "./AccountMenu";
import { Trash2 } from "lucide-react";
import { creativeRoutes } from "./creativeRoutes";
import { openCommandPalette } from "@/lib/appEvents";
import BrandMark from "@/components/BrandMark";

const primaryNavigation = [
  { icon: HomeIcon, label: "Home", path: "/home" },
  { icon: PenIcon, label: "All notes", path: "/notes" },
  ...creativeRoutes,
  { path: "/trash", label: "Trash", icon: Trash2 },
  { icon: BookmarkIcon, label: "Favourites", path: "/favorites" },
  { icon: ArchiveIcon, label: "Archive", path: "/archive" },
  { icon: FolderIcon, label: "Folders", path: "/folders" },
  { icon: TagIcon, label: "Tags", path: "/tags" },
];

const navigationClass = (isActive: boolean) => {
  return `flex h-[clamp(1.65rem,5dvh,2.125rem)] items-center gap-2 rounded-[var(--app-radius-control)] px-3 text-sm transition-colors ${
    isActive
      ? "bg-[var(--app-active)] font-bold text-[var(--app-text)]"
      : "text-[var(--app-muted)] hover:bg-[var(--app-raised)] hover:text-[var(--app-text)]"
  }`;
};

const Sidebar: React.FC = () => {
  return (
    <aside className="sticky top-0 z-40 hidden h-dvh w-60 shrink-0 flex-col border-r border-[var(--app-border)] bg-[var(--app-ground)] px-3 py-2 min-[1101px]:flex">
      <div className="flex h-9 shrink-0 items-center gap-2 px-2">
        <BrandMark />
        <span className="text-sm font-semibold tracking-[-0.01em] text-[var(--app-text)]">
          Not-lify
        </span>
      </div>

      <button type="button" aria-label="Search notes and commands" aria-haspopup="dialog" onClick={openCommandPalette} className="mt-1 flex w-full shrink-0 items-center gap-2 rounded-lg bg-[var(--app-active)] px-3 py-2 text-sm text-[var(--app-muted)] hover:text-[var(--app-text)]"><Search size={18} />Search</button>
      <NavLink to="/create" className="my-2 inline-flex min-h-10 w-fit items-center gap-2 rounded-full bg-primary px-4 text-sm font-bold text-ink hover:brightness-105"><PlusIcon size={17} />New note</NavLink>
      <nav aria-label="Main navigation" className="grid gap-y-[clamp(2px,0.8dvh,7px)] [@media(max-height:520px)]:grid-cols-2 [@media(max-height:520px)]:gap-y-1 [@media(max-height:520px)]:[&_a]:px-1">
        {primaryNavigation.map(({ icon: Icon, label, path }) => (
          <NavLink
            key={path}
            className={({ isActive }) => navigationClass(isActive)}
            to={path}
          >
            <Icon size={16} strokeWidth={1.6} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto shrink-0 border-t border-[var(--app-rule)] pt-1">
        <AccountMenu />
      </div>
    </aside>
  );
};

export default Sidebar;

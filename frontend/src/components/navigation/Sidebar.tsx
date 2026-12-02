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
import { creativeRoutes } from "./creativeRoutes";
import { openCommandPalette } from "@/lib/appEvents";
import BrandMark from "@/components/BrandMark";

const primaryNavigation = [
  { icon: HomeIcon, label: "Home", path: "/home" },
  { icon: PenIcon, label: "All notes", path: "/notes" },
  ...creativeRoutes,
  { icon: BookmarkIcon, label: "Favourites", path: "/favorites" },
  { icon: ArchiveIcon, label: "Archive", path: "/archive" },
  { icon: FolderIcon, label: "Folders", path: "/folders" },
  { icon: TagIcon, label: "Tags", path: "/tags" },
];

function navigationClass(isActive: boolean) {
  return `flex h-9 items-center gap-2 rounded-[var(--app-radius-control)] px-3 text-sm transition-colors ${
    isActive
      ? "bg-[var(--app-active)] font-bold text-[var(--app-text)]"
      : "text-[var(--app-muted)] hover:bg-[var(--app-raised)] hover:text-[var(--app-text)]"
  }`;
}

const Sidebar: React.FC = () => {
  return (
    <aside className="sticky top-0 z-40 hidden h-screen w-60 shrink-0 flex-col border-r border-[var(--app-border)] bg-[var(--app-ground)] overflow-y-auto p-3 min-[1101px]:flex">
      <div className="flex h-11 items-center gap-2 px-2">
        <BrandMark />
        <span className="text-sm font-semibold tracking-[-0.01em] text-[var(--app-text)]">
          Not-lify
        </span>
      </div>

      <button type="button" aria-label="Search notes and commands" aria-haspopup="dialog" onClick={openCommandPalette} className="mt-3 flex w-full shrink-0 items-center gap-2 rounded-lg bg-[var(--app-active)] px-3 py-3 text-sm text-[var(--app-muted)] hover:text-[var(--app-text)]"><Search size={18} />Search</button>
      <NavLink to="/create" className="mt-2 mb-5 inline-flex min-h-10 w-fit items-center gap-2 rounded-full bg-primary px-4 text-sm font-bold text-ink hover:brightness-105"><PlusIcon size={17} />New note</NavLink>
      <nav aria-label="Main navigation" className="space-y-1">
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

      <div className="mt-auto border-t border-[var(--app-rule)] pt-3">
        <AccountMenu />
      </div>
    </aside>
  );
};

export default Sidebar;

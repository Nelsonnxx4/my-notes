import { primaryButton } from "@/styles/buttons";
import { useEffect, useRef, useState } from "react";
import { Archive, Ellipsis, Folder, Home, PenSquare, Plus, Star, Tag, X } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";

import WorkspaceDialog from "@/components/WorkspaceDialog";
import { creativeRoutes } from "./creativeRoutes";

const links = [
  { path: "/home", icon: Home, label: "Home" },
  { path: "/notes", icon: PenSquare, label: "Notes" },
  { path: "/create", icon: Plus, label: "Create", accent: true },
  { path: "/favorites", icon: Star, label: "Favourites" },
];

const moreLinks = [
  { path: "/folders", icon: Folder, label: "Folders" },
  ...creativeRoutes,
  { path: "/tags", icon: Tag, label: "Tags" },
  { path: "/archive", icon: Archive, label: "Archive" },
];

const navItem = "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px]";
const navColor = (active: boolean) => active
  ? "font-semibold text-[var(--app-focus)] shadow-[inset_0_2px_var(--color-primary)]"
  : "text-[var(--app-muted)]";

const BottomNavbar = () => {
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const firstLinkRef = useRef<HTMLAnchorElement>(null);
  const isMoreActive = moreLinks.some(({ path }) => path === pathname);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1101px)");
    const closeOnDesktop = () => {
      if (desktop.matches) setMoreOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);

    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <>
      <nav
        aria-label="Mobile navigation"
        className="bg-[var(--app-surface)] [@media(prefers-reduced-transparency:no-preference)_and_(prefers-contrast:no-preference)]:supports-backdrop-filter:bg-[color-mix(in_srgb,var(--app-surface)_90%,transparent)] [@media(prefers-reduced-transparency:no-preference)_and_(prefers-contrast:no-preference)]:backdrop-blur-lg fixed inset-x-0 bottom-0 z-50 border-t border-[var(--app-border)] px-2 pb-[env(safe-area-inset-bottom)] min-[1101px]:hidden"
      >
        <div className="flex h-16 items-stretch justify-between">
          {links.map(({ path, icon: Icon, label, accent }) => (
            <NavLink
              key={path}
              aria-label={label}
              className={({ isActive }) => navItem + " " + navColor(isActive)}
              to={path}
            >
              <span className={accent
                ? primaryButton + " rounded-lg! grid h-7 w-9 place-items-center"
                : "grid h-7 w-9 place-items-center"}
              >
                <Icon aria-hidden="true" size={accent ? 18 : 17} strokeWidth={1.7} />
              </span>
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
          <button
            aria-expanded={moreOpen}
            aria-haspopup="dialog"
            className={navItem + " " + navColor(isMoreActive)}
            type="button"
            onClick={() => setMoreOpen(true)}
          >
            <span className="grid h-7 w-9 place-items-center">
              <Ellipsis aria-hidden="true" size={19} strokeWidth={1.7} />
            </span>
            More
          </button>
        </div>
      </nav>
      <WorkspaceDialog
        className="top-auto! bottom-[max(.75rem,env(safe-area-inset-bottom))]! max-w-[30rem]"
        initialFocusRef={firstLinkRef}
        isOpen={moreOpen}
        title="More"
        onClose={() => setMoreOpen(false)}
      >
        <div className="flex items-center justify-between px-3 pt-2">
          <p aria-hidden="true" className="text-base font-semibold">More</p>
          <button
            aria-label="Close more navigation"
            className="grid size-11 place-items-center rounded-[var(--app-radius-control)] hover:bg-[var(--app-raised)]"
            type="button"
            onClick={() => setMoreOpen(false)}
          >
            <X aria-hidden="true" size={19} />
          </button>
        </div>
        <nav aria-label="More destinations" className="p-2">
          {moreLinks.map(({ path, icon: Icon, label }, index) => (
            <NavLink
              key={path}
              ref={index === 0 ? firstLinkRef : undefined}
              className={({ isActive }) =>
                "flex min-h-11 items-center gap-3 rounded-[var(--app-radius-control)] px-3 text-sm " +
                (isActive ? "bg-[var(--app-active)] font-semibold" : "hover:bg-[var(--app-raised)]")
              }
              to={path}
              onClick={() => setMoreOpen(false)}
            >
              <Icon aria-hidden="true" size={17} strokeWidth={1.7} />
              {label}
            </NavLink>
          ))}
        </nav>
      </WorkspaceDialog>
    </>
  );
};

export default BottomNavbar;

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

const navItem = "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-xs leading-tight max-[359px]:text-[11px] max-[359px]:tracking-tight";
const navColor = (active: boolean) => active
  ? "bg-[var(--app-focus-soft)] font-semibold text-[var(--app-focus)]"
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
        className="fixed inset-x-0 bottom-0 z-50 border-t border-[var(--app-border)] bg-[var(--app-surface)] pb-[env(safe-area-inset-bottom)] pl-[max(.5rem,env(safe-area-inset-left))] pr-[max(.5rem,env(safe-area-inset-right))] min-[1101px]:hidden"
      >
        <div className="mx-auto flex h-16 max-w-xl items-stretch justify-between gap-1 py-1.5">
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
                <Icon aria-hidden="true" size={20} strokeWidth={1.7} />
              </span>
              <span className="max-w-full truncate">{label}</span>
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
        className="top-auto! bottom-[max(.75rem,env(safe-area-inset-bottom))]! max-h-[calc(100dvh-max(.75rem,env(safe-area-inset-bottom))-max(.75rem,env(safe-area-inset-top)))]! max-w-[30rem] overscroll-contain"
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
        <nav aria-label="More destinations" className="grid grid-cols-2 gap-1 p-2">
          {moreLinks.map(({ path, icon: Icon, label }, index) => (
            <NavLink
              key={path}
              ref={index === 0 ? firstLinkRef : undefined}
              className={({ isActive }) =>
                "flex min-h-11 min-w-0 items-center gap-2 rounded-[var(--app-radius-control)] px-2.5 text-sm " +
                (isActive ? "bg-[var(--app-active)] font-semibold" : "hover:bg-[var(--app-raised)]")
              }
              to={path}
              onClick={() => setMoreOpen(false)}
            >
              <Icon aria-hidden="true" className="shrink-0" size={17} strokeWidth={1.7} />
              {label}
            </NavLink>
          ))}
        </nav>
      </WorkspaceDialog>
    </>
  );
};

export default BottomNavbar;

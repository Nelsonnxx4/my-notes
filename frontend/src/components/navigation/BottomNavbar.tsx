import { primaryButton } from "@/styles/buttons";
import { useEffect, useRef, useState } from "react";
import { Archive, Ellipsis, Folder, Home, PenSquare, Plus, Star, Tag, X } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";

import WorkspaceDialog from "@/components/WorkspaceDialog";
import { useAppearance } from "@/contexts/AppearanceContext";
import { Trash2 } from "lucide-react";
import { creativeRoutes } from "./creativeRoutes";
import AccountMenu from "./AccountMenu";

const links = [
  { path: "/home", icon: Home, label: "Home" },
  { path: "/notes", icon: PenSquare, label: "Notes" },
  { path: "/create", icon: Plus, label: "Create", accent: true },
  { path: "/favorites", icon: Star, label: "Favourites" },
];

const moreLinks = [
  { path: "/folders", icon: Folder, label: "Folders" },
  ...creativeRoutes,
  { path: "/trash", label: "Trash", icon: Trash2 },
  { path: "/tags", icon: Tag, label: "Tags" },
  { path: "/archive", icon: Archive, label: "Archive" },
];

const navItem = "grid min-w-0 flex-1 place-items-center rounded-xl";
const navColor = (active: boolean, side: boolean) => active
  ? (side ? "rail-selected" : "bg-[var(--app-focus-soft)]") + " text-[var(--app-focus)]"
  : "text-[var(--app-muted)]";

const MobileNavbar = () => {
  const { mobileNavPosition } = useAppearance();
  const side = mobileNavPosition === "side";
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
        data-mobile-navigation={mobileNavPosition}
        aria-label="Mobile navigation"
        className={"border-[var(--app-border)] bg-[var(--app-surface)] pb-[env(safe-area-inset-bottom)] min-[1101px]:hidden " + (side
          ? "sticky top-0 z-40 flex h-dvh shrink-0 self-start flex-col border-r pl-[env(safe-area-inset-left)] pt-[calc(3.5rem+env(safe-area-inset-top))]"
          : "fixed inset-x-0 bottom-0 z-50 border-t pl-[max(.5rem,env(safe-area-inset-left))] pr-[max(.5rem,env(safe-area-inset-right))]")}
      >
        <div className={side ? "flex min-h-0 w-14 flex-col gap-2 overflow-y-auto p-1.5 [&>*]:min-h-11" : "mx-auto flex h-16 max-w-xl items-stretch justify-between gap-1 py-1.5"}>
          {links.map(({ path, icon: Icon, label, accent }) => (
            <NavLink
              key={path}
              aria-label={label}
              className={({ isActive }) => navItem + " " + navColor(isActive, side)}
              to={path}
            >
              <span className={accent
                ? primaryButton + " rounded-lg! grid h-7 w-9 place-items-center"
                : "grid h-7 w-9 place-items-center"}
              >
                <Icon aria-hidden="true" size={20} strokeWidth={side ? 1.5 : 1.7} />
              </span>
            </NavLink>
          ))}
          <button
            aria-label="More"
            aria-expanded={moreOpen}
            aria-haspopup="dialog"
            className={navItem + " " + navColor(isMoreActive || moreOpen, side)}
            type="button"
            onClick={() => setMoreOpen(true)}
          >
            <span className="grid h-7 w-9 place-items-center">
              <Ellipsis aria-hidden="true" size={19} strokeWidth={side ? 1.5 : 1.7} />
            </span>
          </button>
        </div>
        {side && <div className="mt-auto shrink-0 p-1.5"><AccountMenu compact rail /></div>}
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

export default MobileNavbar;

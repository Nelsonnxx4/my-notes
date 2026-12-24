import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

const titles: Record<string, string> = {
  "/home": "Home",
  "/notes": "All notes",
  "/shared": "Shared with me",
  "/create": "New note",
  "/favorites": "Favourites",
  "/archive": "Archive",
  "/folders": "Folders",
  "/tags": "Tags",
  "/tasks": "Tasks",
  "/reminders": "Reminders",
  "/templates": "Templates",
  "/sketch": "Sketch",
  "/settings": "Settings",
  "/welcome": "Welcome",
  "/auth/login": "Sign in",
  "/auth/signup": "Create an account",
  "/auth/verify": "Verify your email",
};

const RouteAccessibility = () => {
  const { pathname } = useLocation();
  const previous = useRef(pathname);
  const title =
    titles[pathname] ??
    (pathname.startsWith("/notes/") ? "Note editor" : pathname.startsWith("/shared/") ? "Shared note" : "Page not found");
  useEffect(() => {
    document.title = title + " · Not-lify";
    if (
      previous.current !== pathname &&
      previous.current !== "/settings" &&
      pathname !== "/settings" &&
      !document.querySelector("dialog[open]")
    ) {
      document
        .getElementById("workspace-content")
        ?.focus({ preventScroll: true });
    }
    previous.current = pathname;
  }, [pathname, title]);
  useEffect(() => {
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === "Tab")
        document.documentElement.dataset.keyboard = "true";
    };
    const pointer = () => {
      delete document.documentElement.dataset.keyboard;
    };
    window.addEventListener("keydown", keyboard, true);
    window.addEventListener("pointerdown", pointer, true);
    return () => {
      window.removeEventListener("keydown", keyboard, true);
      window.removeEventListener("pointerdown", pointer, true);
    };
  }, []);
  return null;
};

export default RouteAccessibility;

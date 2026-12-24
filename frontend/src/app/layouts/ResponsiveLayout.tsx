import { MotionConfig, useReducedMotion } from "framer-motion";
import { lazy, Suspense, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigate, useOutlet } from "react-router-dom";

import CommandPalette from "@/components/CommandPalette";
import Header from "@/components/Header";
import MobileNavbar from "@/components/navigation/BottomNavbar";
import Sidebar from "@/components/navigation/Sidebar";
import { useAutoSync } from "@/hooks/useAutoSync";
import WorkspaceDialog from "@/components/WorkspaceDialog";
import RouteLoading from "@/components/RouteLoading";
import TrashNotice from "@/components/TrashNotice";
import { ReminderAlerts } from "@/components/Reminders";

const HomePage = lazy(() => import("@/pages/HomePage"));

const ResponsiveLayout = () => {
  const prefersReducedMotion = useReducedMotion();
  const location = useLocation();
  const navigate = useNavigate();
  const closeSettings = () => {
    if (lastWorkspace.current) navigate(-1);
    else navigate("/home", { replace: true });
    requestAnimationFrame(() => {
      const avatar = [...document.querySelectorAll<HTMLButtonElement>("[data-account-trigger]")].find(button => button.getClientRects().length);
      avatar?.focus({ preventScroll: true });
    });
  };

  const outlet = useOutlet({ closeSettings });
  const settingsOpen = location.pathname.replace(/\/$/, "") === "/settings";
  const lastWorkspace = useRef<ReturnType<typeof useOutlet>>(null);

  useLayoutEffect(() => {
    if (!settingsOpen) {
      lastWorkspace.current = outlet;
    }
  }, [outlet, settingsOpen]);

  useAutoSync();

  return (
    <MotionConfig
      reducedMotion="user"
      transition={prefersReducedMotion ? { duration: 0 } : undefined}
    >
      <a className="fixed top-[calc(.5rem+env(safe-area-inset-top))] left-2 z-60 rounded-md bg-[var(--app-surface)] px-3.5 py-2.5 [clip-path:inset(50%)] focus:[clip-path:none]" href="#workspace-content">
        Skip to content
      </a>
      <Header />
      <div className="flex min-h-svh">
        <Sidebar />
        <MobileNavbar />
        <div className="min-w-0 flex-1 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]" id="workspace-content" tabIndex={-1}>
          <Suspense fallback={<RouteLoading />}>
            {settingsOpen ? (lastWorkspace.current ?? <HomePage />) : outlet}
          </Suspense>
        </div>
      </div>
      <TrashNotice />
      <ReminderAlerts />
      {!settingsOpen && <CommandPalette />}
      {settingsOpen && (
        <WorkspaceDialog
          title="Settings"
          isOpen
          className="settings-dialog fixed inset-0! m-auto! h-[min(80dvh,47rem)] max-h-none! w-[min(88vw,74rem)]! max-w-none overflow-hidden backdrop:backdrop-blur-xs [&>div]:h-full max-md:h-dvh max-md:w-full! max-md:rounded-none max-md:border-0"
          onClose={closeSettings}
        >
          <Suspense fallback={<RouteLoading />}>{outlet}</Suspense>
        </WorkspaceDialog>
      )}
    </MotionConfig>
  );
};

export default ResponsiveLayout;

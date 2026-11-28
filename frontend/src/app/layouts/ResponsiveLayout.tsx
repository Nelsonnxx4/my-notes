import { MotionConfig, useReducedMotion } from "framer-motion";
import { Outlet } from "react-router-dom";

import CommandPalette from "@/components/CommandPalette";
import Header from "@/components/Header";
import BottomNavbar from "@/components/navigation/BottomNavbar";
import Sidebar from "@/components/navigation/Sidebar";
import { useAutoSync } from "@/hooks/useAutoSync";

import "@/styles/workspace.css";

const ResponsiveLayout = () => {
  const prefersReducedMotion = useReducedMotion();

  useAutoSync();

  return (
    <MotionConfig
      reducedMotion="user"
      transition={prefersReducedMotion ? { duration: 0 } : undefined}
    >
      <a className="workspace-skip-link" href="#workspace-content">
        Skip to content
      </a>
      <Header />
      <div className="flex min-h-screen">
        <Sidebar />
        <div className="min-w-0 flex-1" id="workspace-content" tabIndex={-1}>
          <Outlet />
        </div>
      </div>
      <BottomNavbar />
      <CommandPalette />
    </MotionConfig>
  );
};

export default ResponsiveLayout;

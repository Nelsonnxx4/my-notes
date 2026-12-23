import { useLocation } from "react-router-dom";
import LoadingSkeleton from "./LoadingSkeleton";

const RouteLoading = ({ fullScreen = false }: { fullScreen?: boolean }) => {
  const { pathname } = useLocation();
  const auth = pathname.startsWith("/auth/");
  const editor = pathname === "/create" || pathname.startsWith("/notes/") || pathname === "/sketch";
  const shape = auth ? "form" : editor ? "editor" : pathname === "/folders" ? "folders"
    : ["/tags", "/tasks", "/settings"].includes(pathname) ? "rows" : "cards";
  return <div className={auth ? "grid min-h-svh items-center px-4 [&>div]:w-full" : "px-4 pt-20 md:px-6 " + (fullScreen ? "min-h-svh" : "")}>
    <LoadingSkeleton label="Loading page" shape={shape} />
  </div>;
};

export default RouteLoading;

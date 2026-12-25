import { lazy, Suspense, useRef } from "react";
import { createBrowserRouter, Navigate, Outlet, useLocation } from "react-router-dom";

import { Provider } from "./provider";
import ProtectedRoute from "./pages/ProtectedRoute/ProtectedRoute";
import RouteAccessibility from "@/components/RouteAccessibility";
import RouteLoading from "@/components/RouteLoading";

const ResponsiveLayout = lazy(() => import("./app/layouts/ResponsiveLayout"));
const AuthPage = lazy(() => import("./pages/AuthPage"));
const VerifyEmailPage = lazy(() => import("./pages/VerifyEmailPage"));
const NoteDetailsPage = lazy(() => import("./pages/NoteDetailsPage"));
const SharedNotesPage = lazy(() => import("./pages/SharedNotesPage"));
const InvitationPage = lazy(() => import("./pages/InvitationPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const CreateNotesPage = lazy(() => import("./pages/CreateNotePage"));
const NotesPage = lazy(() => import("./pages/NotesPage"));
const FavoritesPage = lazy(() => import("./pages/FavoritesPage"));
const RecoveryPage = lazy(() => import("./pages/RecoveryPage"));
const ArchivePage = lazy(() => import("./pages/ArchivePage"));
const TagsPage = lazy(() => import("./pages/TagsPage"));
const HomePage = lazy(() => import("./pages/HomePage"));
const SketchPage = lazy(() => import("./pages/SketchPage"));
const TasksPage = lazy(() => import("./pages/TasksPage"));
const RemindersPage = lazy(() => import("./pages/RemindersPage"));
const TemplatesPage = lazy(() => import("./pages/TemplatesPage"));
const WelcomePage = lazy(() => import("./pages/WelcomePage"));
const FolderPage = lazy(() => import("./pages/FolderPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

const RootLayout = () => (
  <Provider>
    <RouteAccessibility />
    <Suspense fallback={<RouteLoading fullScreen />}>
      <Outlet />
    </Suspense>
  </Provider>
);

const AppLayout = () => (
  <ProtectedRoute>
    <ResponsiveLayout />
  </ProtectedRoute>
);

function DraftEditorRoute({ sketch = false }: { sketch?: boolean }) {
  const { pathname, search } = useLocation();
  const key = useRef(search);
  // Settings overlays the mounted editor and has its own query string.
  if (pathname !== "/settings") key.current = search;
  return sketch ? <SketchPage key={key.current} /> : <CreateNotesPage key={key.current} />;
}

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: (
      <main className="mx-auto max-w-md px-6 py-16" role="alert">
        <h1 className="text-xl font-semibold">We couldn’t open this page</h1>
        <p className="my-4">Please try again or go back to your notes.</p>
        <button className="mr-6 underline" onClick={() => window.location.reload()}>Try again</button>
        <a className="underline" href="/home">Go home</a>
      </main>
    ),
    children: [
      { path: "/", element: <Navigate replace to="/home" /> },

      {
        path: "/auth/login",
        element: <AuthPage key="login" mode="login" />,
      },
      {
        path: "/auth/signup",
        element: <AuthPage key="signup" mode="signup" />,
      },
      { path: "/auth/verify", element: <VerifyEmailPage /> },
      { path: "/invite/:id", element: <InvitationPage /> },

      {
        element: <AppLayout />,
        children: [
          { path: "/home", element: <HomePage /> },
          { path: "/tasks", element: <TasksPage /> },
          { path: "/reminders", element: <RemindersPage /> },
          { path: "/sketch", element: <DraftEditorRoute sketch /> },
          { path: "/templates", element: <TemplatesPage /> },
          { path: "/welcome", element: <WelcomePage /> },
          { path: "/folders", element: <FolderPage /> },
          { path: "/notes", element: <NotesPage /> },
          { path: "/shared", element: <SharedNotesPage /> },
          { path: "/shared/:id", element: <SharedNotesPage /> },
          { path: "/notes/:id", element: <NoteDetailsPage /> },
          { path: "/create", element: <DraftEditorRoute /> },
          { path: "/favorites", element: <FavoritesPage /> },
          { path: "/trash", element: <RecoveryPage /> },
          { path: "/notes/:id/history", element: <RecoveryPage /> },
          { path: "/archive", element: <ArchivePage /> },
          { path: "/tags", element: <TagsPage /> },
          { path: "/settings", element: <SettingsPage /> },
        ],
      },

      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);

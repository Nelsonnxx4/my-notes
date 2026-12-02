import { createBrowserRouter, Navigate, Outlet } from "react-router-dom";

import { Provider } from "./provider";
import ProtectedRoute from "./pages/ProtectedRoute/ProtectedRoute";
import AuthPage from "./pages/AuthPage";
import VerifyEmailPage from "./pages/VerifyEmailPage";
import NoteDetailsPage from "./pages/NoteDetailsPage";
import SettingsPage from "./pages/SettingsPage";
import CreateNotesPage from "./pages/CreateNotePage";
import NotesPage from "./pages/NotesPage";
import FavoritesPage from "./pages/FavoritesPage";
import ArchivePage from "./pages/ArchivePage";
import TagsPage from "./pages/TagsPage";
import HomePage from "./pages/HomePage";
import SketchPage from "./pages/SketchPage";
import TasksPage from "./pages/TasksPage";
import TemplatesPage from "./pages/TemplatesPage";
import WelcomePage from "./pages/WelcomePage";
import FolderPage from "./pages/FolderPage";
import NotFoundPage from "./pages/NotFoundPage";

import ResponsiveLayout from "@/app/layouts/ResponsiveLayout";
import RouteAccessibility from "@/components/RouteAccessibility";

const RootLayout = () => (
  <Provider>
    <RouteAccessibility />
    <Outlet />
  </Provider>
);

const AppLayout = () => (
  <ProtectedRoute>
    <ResponsiveLayout />
  </ProtectedRoute>
);

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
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

      {
        element: <AppLayout />,
        children: [
          { path: "/home", element: <HomePage /> },
          { path: "/tasks", element: <TasksPage /> },
          { path: "/sketch", element: <SketchPage /> },
          { path: "/templates", element: <TemplatesPage /> },
          { path: "/welcome", element: <WelcomePage /> },
          { path: "/folders", element: <FolderPage /> },
          { path: "/notes", element: <NotesPage /> },
          { path: "/notes/:id", element: <NoteDetailsPage /> },
          { path: "/create", element: <CreateNotesPage /> },
          { path: "/favorites", element: <FavoritesPage /> },
          { path: "/archive", element: <ArchivePage /> },
          { path: "/tags", element: <TagsPage /> },
          { path: "/settings", element: <SettingsPage /> },
        ],
      },

      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);

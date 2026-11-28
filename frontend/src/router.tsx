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
import FolderPage from "./pages/FolderPage";
import NotFoundPage from "./pages/NotFoundPage";

import ResponsiveLayout from "@/app/layouts/ResponsiveLayout";

const RootLayout = () => (
  <Provider>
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

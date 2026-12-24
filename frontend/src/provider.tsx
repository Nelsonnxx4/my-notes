import type { NavigateOptions } from "react-router-dom";

import { HeroUIProvider } from "@heroui/system";
import { useHref, useNavigate } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";

import { useState, type ReactNode } from "react";
import { createQueryClient } from "@/lib/queryClient";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { AppearanceProvider } from "@/contexts/AppearanceContext";
import { NoteFiltersProvider } from "@/contexts/NoteFiltersContext";
import { SyncStatusProvider } from "@/contexts/SyncStatusContext";
import { PreferencesProvider } from "@/contexts/Preferences";

declare module "@react-types/shared" {
  interface RouterConfig {
    routerOptions: NavigateOptions;
  }
}

const SessionQueries = ({ children }: { children: ReactNode }) => {
  const [client] = useState(createQueryClient);
  return (
    <QueryClientProvider client={client}>
      <PreferencesProvider><SyncStatusProvider>{children}</SyncStatusProvider></PreferencesProvider>
    </QueryClientProvider>
  );
};

const SessionBoundary = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  return <SessionQueries key={user ? "user:" + user.id : "guest"}>{children}</SessionQueries>;
};

export const Provider = ({ children }: { children: React.ReactNode }) => {
  const navigate = useNavigate();

  return (
    <AuthProvider>
      <AppearanceProvider>
        <SessionBoundary>
          <NoteFiltersProvider>
            <HeroUIProvider navigate={navigate} useHref={useHref}>
              {children}
            </HeroUIProvider>
          </NoteFiltersProvider>
        </SessionBoundary>
      </AppearanceProvider>
    </AuthProvider>
  );
};

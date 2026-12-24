import { createContext, useContext, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/api/axios";
import { useAuth } from "./AuthContext";
import type { NoteFont } from "@/lib/noteDocument";

const defaults = {
  emailReminders: false,
  invitationEmails: true,
  banners: true,
  hideContent: true,
  templates: true,
  confirmDelete: true,
  shortcuts: true,
  writing: true,
  recording: true,
  transcription: true,
  showAssistant: true,
  incoming: true,
  defaultEdit: false,
  font: "inter" as NoteFont,
  background: "#FFFFFF",
  spacing: "normal",
  shareAudio: "ask",
};
export type Preferences = typeof defaults;
type Controls = {
  prefs: Preferences;
  update: (change: Partial<Preferences>) => void;
  pending: boolean;
  failed: boolean;
  reload: () => void;
  alerts: boolean;
  toggleAlerts: () => Promise<void>;
  alertNotice: string;
};
const Context = createContext<Controls | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const cache = useQueryClient();
  const key = ["preferences", user?.id];
  const localKey = "preferences:" + user?.id;
  const alertKey = "alerts:" + user?.id;
  const [alerts, setAlerts] = useState(
    () =>
      localStorage.getItem(alertKey) === "on" &&
      "Notification" in window &&
      Notification.permission === "granted",
  );
  const [alertNotice, setNotice] = useState("");
  const [last] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem(localKey) ?? "{}",
      ) as Partial<Preferences>;
    } catch {
      return {};
    }
  });
  const remember = (value: Partial<Preferences>) => {
    const result = { ...defaults, ...value };
    try {
      localStorage.setItem(localKey, JSON.stringify(result));
    } catch {
      /* Offline cache is optional. */
    }
    return result;
  };
  const query = useQuery({
    queryKey: key,
    enabled: !!user,
    retry: false,
    staleTime: 30000,
    refetchInterval: 120000,
    queryFn: async ({ signal }) =>
      remember((await api.get("/preferences", { signal })).data),
  });
  const change = useMutation({
    mutationFn: async (value: Partial<Preferences>) =>
      (await api.patch("/preferences", value)).data,
    onMutate: async () => {
      await cache.cancelQueries({ queryKey: key });
    },
    onSuccess: (value) => {
      cache.setQueryData(key, remember(value));
    },
  });
  async function toggleAlerts() {
    setNotice("");
    try {
      if (
        !alerts &&
        (!("Notification" in window) ||
          (await Notification.requestPermission()) !== "granted")
      ) {
        setNotice(
          "Allow notifications in your browser’s site settings to receive alerts.",
        );
        return;
      }
      localStorage.setItem(alertKey, alerts ? "off" : "on");
      setAlerts(!alerts);
    } catch {
      setNotice("Browser alerts are unavailable on this device.");
    }
  }
  return (
    <Context.Provider
      value={{
        prefs: query.data ?? { ...defaults, ...last },
        update: change.mutate,
        pending: change.isPending || query.isLoading,
        failed: change.isError || query.isError,
        reload: () => {
          change.reset();
          void query.refetch();
        },
        alerts,
        toggleAlerts,
        alertNotice,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function usePreferences() {
  const value = useContext(Context);
  if (!value) throw new Error("PreferencesProvider is missing");
  return value;
}

import { secondaryButton } from "@/styles/buttons";
import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import SyncStatus from "@/components/SyncStatus";
import { useSyncStatus } from "@/contexts/SyncStatusContext";
import SettingField from "./ui/SettingsField";
import Toggle from "./ui/Toggle";

const SyncSettings = () => {
  const queryClient = useQueryClient();
  const { state, flush } = useSyncStatus();
  const [refreshing, setRefreshing] = useState(false);
  const [autoSync, setAutoSync] = useState(
    () => localStorage.getItem("app:autoSync") !== "false",
  );

  const updateAutoSync = (enabled: boolean) => {
    setAutoSync(enabled);
    localStorage.setItem("app:autoSync", String(enabled));
    window.dispatchEvent(new CustomEvent("app:autoSync", { detail: enabled }));
  };

  const syncNow = async () => {
    setRefreshing(true);
    try {
      await flush();
      await Promise.all(["notes", "folders", "tags"].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ));
    } finally {
      setRefreshing(false);
    }
  };

  const busy = refreshing || state === "saving";
  return (
    <div className="w-full space-y-6">
      <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-raised)] p-3">
        <SyncStatus />
      </div>
      <SettingField
        description="Check periodically for workspace changes from other devices."
        label="Refresh automatically"
      >
        <Toggle label="Refresh automatically" enabled={autoSync} onChange={updateAutoSync} />
      </SettingField>
      <button
        className={secondaryButton + " inline-flex w-[30%] min-w-fit items-center justify-center gap-2 whitespace-nowrap px-3 py-2.5 text-sm"}
        disabled={busy || !navigator.onLine}
        type="button"
        onClick={() => void syncNow()}
      >
        <RefreshCw aria-hidden="true" className={busy ? "motion-safe:animate-spin" : ""} size={15} />
        {busy ? "Syncing..." : "Sync now"}
      </button>
    </div>
  );
};

export default SyncSettings;

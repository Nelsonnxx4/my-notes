import { Check, CloudOff, RefreshCw, TriangleAlert } from "lucide-react";

import { useSyncStatus } from "@/contexts/SyncStatusContext";

const SyncStatus = () => {
  const { state, pendingCount, flush } = useSyncStatus();
  const config = {
    saved: { label: "Saved", icon: Check },
    saving: { label: "Saving", icon: RefreshCw },
    queued: { label: "Saved on this device", icon: CloudOff },
    offline: { label: "Offline", icon: CloudOff },
    error: { label: "Retry sync", icon: TriangleAlert },
    temporary: { label: "Drafts not stored", icon: TriangleAlert },
  }[state];
  const Icon = config.icon;
  const status = (
    <span role="status" className="inline-flex items-center gap-1.5">
      <Icon aria-hidden="true" className={state === "saving" ? "motion-safe:animate-spin" : ""} size={14} />
      {config.label}
      {pendingCount > 0 && <span className="sr-only">, {pendingCount} pending</span>}
    </span>
  );

  return state === "error" || state === "temporary" ? (
    <button className="px-2 py-1 text-xs text-[var(--app-muted)]" type="button" onClick={() => void flush()}>
      {status}
    </button>
  ) : (
    <span className="px-2 py-1 text-xs text-[var(--app-muted)]">{status}</span>
  );
};

export default SyncStatus;

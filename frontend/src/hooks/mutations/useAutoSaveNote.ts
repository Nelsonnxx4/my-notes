import { useCallback } from "react";

import type { UpdateNotePayload } from "@/types";
import { useSyncStatus } from "@/contexts/SyncStatusContext";
import { sanitizeNoteHtml } from "@/lib/sanitizeHtml";

export const useAutoSaveNote = () => {
  const { saveDraft, state } = useSyncStatus();
  const save = useCallback((id: string, payload: UpdateNotePayload) =>
    saveDraft(id, {
      ...payload,
      ...(payload.content !== undefined && { content: sanitizeNoteHtml(payload.content) }),
    }), [saveDraft]);
  return { save, isSaving: state === "saving" };
};

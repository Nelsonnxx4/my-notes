import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { restoreNote } from "@/api/notes.api";
import { broadcastNotesChanged } from "@/lib/noteEvents";
import { useAuth } from "@/contexts/AuthContext";

export default function TrashNotice() {
  const client = useQueryClient();
  const { user } = useAuth();
  const [removed, setRemoved] = useState("");
  useEffect(() => {
    setRemoved("");
    const notify = (event: Event) => {
      setRemoved((event as CustomEvent<string>).detail);
      for (const key of ["trash", "notes", "folders", "tags", "favorites"]) {
        void client.invalidateQueries({ queryKey: [key] });
      }
    };
    window.addEventListener("notlify:trashed", notify);
    return () => window.removeEventListener("notlify:trashed", notify);
  }, [client, user?.id]);
  const undo = useMutation({ mutationFn: restoreNote, onSuccess: (_result, id) => {
    setRemoved(current => current === id ? "" : current);
    void client.invalidateQueries();
    broadcastNotesChanged();
  } });
  if (!removed) return null;
  return <aside className="fixed inset-x-3 bottom-24 z-50 mx-auto flex w-fit items-center gap-3 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] px-4 shadow-lg min-[1101px]:bottom-5">
    <span role="status">{undo.isError ? "Couldn’t undo. Try again or open Trash." : "Note moved to Trash."}</span>
    <button className="min-h-11 font-semibold text-[var(--app-focus)]" disabled={undo.isPending} onClick={() => undo.mutate(removed)}>Undo</button>
    <button className="min-h-11 text-sm" onClick={() => setRemoved("")}>Dismiss</button>
  </aside>;
}

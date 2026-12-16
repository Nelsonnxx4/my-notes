import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";

import type { Note, Tag, UpdateNotePayload } from "@/types";
import { getNote, updateNote } from "@/api/notes.api";
import WorkspaceDialog from "@/components/WorkspaceDialog";
import NotePreview from "@/components/NotePreview";
import { useAuth } from "@/contexts/AuthContext";
import {
  acknowledgeNoteUpdate, getQueuedNoteUpdates, listenForQueuedNoteChanges, queueNoteUpdate,
  type PendingNoteUpdate,
} from "@/lib/offlineMutationQueue";
import { broadcastNotesChanged, listenForNoteChanges } from "@/lib/noteEvents";

export type SyncState = "saved" | "saving" | "queued" | "offline" | "error" | "temporary";

interface SyncStatusContextValue {
  state: SyncState;
  pendingCount: number;
  flush: () => Promise<void>;
  saveDraft: (noteId: string, payload: UpdateNotePayload) => Promise<void>;
}

const SyncStatusContext = createContext<SyncStatusContextValue | null>(null);
const AUTOSAVE_DELAY_MS = 800;

const statusForDrafts = (drafts: PendingNoteUpdate[]): SyncState => {
  if (drafts.some((draft) => !draft.durable)) return "temporary";
  if (drafts.length) return "queued";
  return navigator.onLine ? "saved" : "offline";
};

const withDraft = (note: Note, draft?: UpdateNotePayload, knownTags: Tag[] = []): Note => {
  const available = new Map([...note.tags, ...knownTags].map(tag => [tag.id, tag]));
  const tags = draft?.tag_ids?.flatMap(id => available.get(id) ?? []) ?? note.tags;
  return { ...note, tags, title: draft?.title ?? note.title, content: draft?.content ?? note.content };
};

export const SyncStatusProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();
  const { user, token } = useAuth();
  const userId = user?.id;
  const [state, setState] = useState<SyncState>(() => navigator.onLine ? "saved" : "offline");
  const [pendingCount, setPendingCount] = useState(0);
  const [conflict, setConflict] = useState<{ draft: PendingNoteUpdate; server: Note } | null>(null);
  const [resolving, setResolving] = useState(false);
  const [resolutionError, setResolutionError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const active = useRef<AbortController>();
  const flushing = useRef<Promise<void>>();
  const writes = useRef(0);
  const requestedWhileFlushing = useRef(false);
  const refreshVersion = useRef(0);

  const currentSession = useCallback((signal?: AbortSignal) =>
    Boolean(userId && token && signal && !signal.aborted && localStorage.getItem("token") === token),
  [userId, token]);

  const refresh = useCallback(async () => {
    const signal = active.current?.signal;
    if (!userId || !currentSession(signal)) return;
    const version = ++refreshVersion.current;
    const drafts = await getQueuedNoteUpdates(userId);
    if (!currentSession(signal) || version !== refreshVersion.current) return;
    setPendingCount(drafts.length);
    if (!writes.current && !flushing.current) {
      setState((status) => status === "error" && drafts.length ? status : statusForDrafts(drafts));
    }
  }, [currentSession, userId]);

  const flush = useCallback((): Promise<void> => {
    const signal = active.current?.signal;
    if (!userId || !token || !currentSession(signal) || !navigator.onLine) return Promise.resolve();
    if (flushing.current) {
      requestedWhileFlushing.current = true;
      return flushing.current;
    }

    const replay = async () => {
      const failed = new Set<string>();
      let saved = false;
      let blocked = false;
      try {
        while (currentSession(signal) && navigator.onLine && !blocked) {
          const queued = await getQueuedNoteUpdates(userId);
          const next = queued.find((draft) => !failed.has(draft.noteId));
          if (!next || !currentSession(signal)) break;
          setState("saving");
          try {
            // Old queued drafts have no known base. Require review before overwriting a saved note.
            const payload = { ...next.payload, expected_updated_at: next.payload.expected_updated_at ?? new Date(0).toISOString() };
            const result = await updateNote(next.noteId, payload, { token, signal });
            if (currentSession(signal)) window.dispatchEvent(new CustomEvent("notlify:note-acknowledged", { detail: result }));
            await acknowledgeNoteUpdate(next, result.updatedAt);
            if (next.payload.tag_ids && currentSession(signal)) {
              void queryClient.invalidateQueries({ queryKey: ["tags"] });
            }
            const pending = (await getQueuedNoteUpdates(userId)).find((draft) => draft.noteId === next.noteId);
            if (!currentSession(signal)) return;
            queryClient.setQueryData(["note", next.noteId], withDraft(result, pending?.payload, queryClient.getQueryData<Tag[]>(["tags"])));
            void queryClient.invalidateQueries({ queryKey: ["versions", next.noteId] });
            queryClient.setQueryData(["history-current", next.noteId], result);
            saved = true;
          } catch (error) {
            if (!currentSession(signal)) return;
            failed.add(next.noteId);
            const status = isAxiosError(error) ? error.response?.status : undefined;
            if (status === 409) {
              const server = await getNote(next.noteId);
              if (!currentSession(signal)) return;
              const p = next.payload;
              if ((p.title === undefined || p.title === server.title) &&
                  (p.content === undefined || p.content === server.content) &&
                  (!p.tag_ids || [...p.tag_ids].sort().join() === server.tags.map(t => t.id).sort().join())) {
                window.dispatchEvent(new CustomEvent("notlify:note-acknowledged", { detail: server }));
                await acknowledgeNoteUpdate(next, server.updatedAt);
                queryClient.setQueryData(["note", next.noteId], server);
                failed.delete(next.noteId);
                saved = true;
              } else {
                setConflict(existing => existing ?? { draft: next, server });
              }
            }
            blocked = !status || ![400, 403, 404, 409, 410, 422].includes(status);
          }
        }
        const remaining = await getQueuedNoteUpdates(userId);
        if (!currentSession(signal)) return;
        refreshVersion.current++;
        setPendingCount(remaining.length);
        setState(writes.current ? "saving"
          : remaining.some((draft) => !draft.durable) ? "temporary"
          : failed.size && navigator.onLine && remaining.length ? "error" : statusForDrafts(remaining));
        if (saved) {
          void queryClient.invalidateQueries({ queryKey: ["notes"] });
          broadcastNotesChanged();
        }
      } catch {
        if (currentSession(signal)) setState("error");
      }
    };

    // A browser lock serializes requests across tabs as well as within this provider.
    const work = navigator.locks
      ? navigator.locks.request("notlify:sync:" + userId, { signal }, replay)
      : replay();
    flushing.current = work.catch(() => {
      if (currentSession(signal)) setState("error");
    }).finally(() => {
      if (active.current?.signal === signal) {
        flushing.current = undefined;
        if (requestedWhileFlushing.current && currentSession(signal)) {
          requestedWhileFlushing.current = false;
          void flush();
        } else {
          void refresh();
        }
      }
    });
    return flushing.current;
  }, [currentSession, queryClient, refresh, token, userId]);

  const saveDraft = useCallback(async (noteId: string, payload: UpdateNotePayload) => {
    const signal = active.current?.signal;
    if (!userId || !currentSession(signal)) return;
    writes.current++;
    setState("saving");
    try {
      await queueNoteUpdate(userId, noteId, payload);
    } finally {
      writes.current--;
    }
    if (!currentSession(signal)) return;
    const drafts = await getQueuedNoteUpdates(userId);
    if (!currentSession(signal)) return;
    const pending = drafts.find((draft) => draft.noteId === noteId);
    if (pending) {
      const tags = queryClient.getQueryData<Tag[]>(["tags"]);
      queryClient.setQueryData<Note>(["note", noteId], (note) => note && withDraft(note, pending.payload, tags));
      queryClient.setQueriesData<Note[]>({ queryKey: ["notes"] }, (notes) =>
        notes?.map((note) => note.id === noteId ? withDraft(note, pending.payload, tags) : note),
      );
    }
    if (!writes.current && !flushing.current) setState(statusForDrafts(drafts));
    void refresh();
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), AUTOSAVE_DELAY_MS);
  }, [currentSession, flush, queryClient, refresh, userId]);

  useEffect(() => {
    setConflict(null);
    setResolutionError("");
    if (!userId) return;
    const controller = new AbortController();
    active.current = controller;
    void refresh();
    void flush();
    const handleOnline = () => void flush();
    const handleOffline = () => void refresh();
    const stopQueue = listenForQueuedNoteChanges(userId, () => void refresh());
    const stopNotes = listenForNoteChanges(() => {
      void queryClient.invalidateQueries({ queryKey: ["notes"] });
    });
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      controller.abort();
      active.current = undefined;
      flushing.current = undefined;
      requestedWhileFlushing.current = false;
      clearTimeout(timer.current);
      stopQueue();
      stopNotes();
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [flush, queryClient, refresh, userId]);

  const value = useMemo(() => ({ state, pendingCount, flush, saveDraft }), [
    state, pendingCount, flush, saveDraft,
  ]);
  const resolve = async (useDevice: boolean) => {
    if (!conflict || !userId || !token || resolving) return;
    const signal = active.current?.signal;
    setResolving(true);
    setResolutionError("");
    try {
      const { draft, server } = conflict;
      const latest = (await getQueuedNoteUpdates(userId)).find(item => item.noteId === draft.noteId);
      if (!currentSession(signal)) return;
      if (latest?.revision !== draft.revision) {
        setConflict(null);
        await flush();
        return;
      }
      const result = useDevice
        ? await updateNote(draft.noteId, { ...draft.payload, expected_updated_at: server.updatedAt }, { token, signal })
        : await getNote(draft.noteId);
      if (!currentSession(signal)) return;
      await acknowledgeNoteUpdate(draft, useDevice ? result.updatedAt : undefined);
      if (!currentSession(signal)) return;
      queryClient.setQueryData(["note", draft.noteId], result);
      window.dispatchEvent(new CustomEvent("notlify:conflict-resolved", { detail: result.id }));
      setConflict(null);
      void queryClient.invalidateQueries({ queryKey: ["notes"] });
      broadcastNotesChanged();
      await flush();
    } catch {
      if (currentSession(signal)) {
        setResolutionError("Couldn’t apply your choice. Your edits are still on this device.");
        try {
          const server = await getNote(conflict.server.id);
          if (currentSession(signal)) setConflict({ ...conflict, server });
        } catch { /* Retry after reconnecting. */ }
      }
    } finally { setResolving(false); }
  };
  const review = conflict?.draft.userId === userId ? conflict : null;
  return <SyncStatusContext.Provider value={value}>{children}
    {review && <WorkspaceDialog title="Resolve note conflict" isOpen onClose={() => { if (!resolving) setConflict(null); }}>
      <div className="space-y-3 p-5">
        <h2 className="text-xl font-semibold">This note changed on another device</h2>
        <h3 className="font-semibold">On this device</h3>
        <NotePreview title={review.draft.payload.title ?? review.server.title} content={review.draft.payload.content ?? review.server.content} />
        <h3 className="font-semibold">Saved to your account</h3><NotePreview {...review.server} />
        <p className="text-sm">Using this device’s edits keeps the previous saved text in version history.</p>
        {resolutionError && <p role="alert">{resolutionError}</p>}
        <div className="flex flex-wrap gap-3 text-sm font-semibold">
          <button className="min-h-11" disabled={resolving} onClick={() => void resolve(true)}>Use device edits</button>
          <button className="min-h-11" disabled={resolving} onClick={() => void resolve(false)}>Use saved note</button>
          <button className="min-h-11" disabled={resolving} onClick={() => setConflict(null)}>Decide later</button>
        </div>
      </div>
    </WorkspaceDialog>}
  </SyncStatusContext.Provider>;
};

export const useSyncStatus = () => {
  const context = useContext(SyncStatusContext);
  if (!context) throw new Error("useSyncStatus must be used within SyncStatusProvider");
  return context;
};

import type { UpdateNotePayload } from "@/types";

const DATABASE_NAME = "notlify-offline";
const STORE_NAME = "account-note-updates";
const QUEUE_CHANGED_EVENT = "notlify:offline-queue-changed";

export interface PendingNoteUpdate {
  userId: string;
  noteId: string;
  revision: string;
  payload: UpdateNotePayload;
  updatedAt: number;
  durable: boolean;
  baseRevision?: string;
}

const fallbackQueue = new Map<string, PendingNoteUpdate>();
const acknowledged = new Map<string, string>();
const keyFor = (userId: string, noteId: string) => JSON.stringify([userId, noteId]);
let channel: BroadcastChannel | undefined;

const getChannel = () => {
  if (typeof BroadcastChannel === "undefined") return undefined;
  return channel ??= new BroadcastChannel(QUEUE_CHANGED_EVENT);
};

const notifyQueueChanged = (userId: string) => {
  getChannel()?.postMessage(userId);
  window.dispatchEvent(new CustomEvent(QUEUE_CHANGED_EVENT, { detail: userId }));
};

const openDatabase = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DATABASE_NAME, 2);
    request.onerror = () => reject(request.error);
    let blocked = false;
    request.onblocked = () => {
      blocked = true;
      reject(new Error("Draft storage upgrade is blocked"));
    };
    request.onupgradeneeded = () => {
      // Leave old, unowned drafts untouched. Their account cannot be inferred safely.
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const store = database.createObjectStore(STORE_NAME, { keyPath: ["userId", "noteId"] });
        store.createIndex("userId", "userId");
      }
    };
    request.onsuccess = () => {
      if (blocked) {
        request.result.close();
        return;
      }
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
  });
};

const transaction = async <T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore, result: (value: T) => void) => void,
): Promise<T> => {
  const database = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = database.transaction(STORE_NAME, mode);
      let value: T;
      tx.oncomplete = () => resolve(value);
      tx.onabort = () => reject(tx.error ?? new Error("Draft storage transaction aborted"));
      action(tx.objectStore(STORE_NAME), (result) => { value = result; });
    });
  } finally {
    database.close();
  }
};

function mergePayload(previous: UpdateNotePayload | undefined, next: UpdateNotePayload) {
  const merged = { ...previous, ...next };
  if (previous?.expected_updated_at) merged.expected_updated_at = previous.expected_updated_at;
  return merged;
}

export const queueNoteUpdate = async (userId: string, noteId: string, payload: UpdateNotePayload) => {
  const key = keyFor(userId, noteId);
  const draft = {
    userId, noteId, payload, updatedAt: Date.now(),
    revision: [...crypto.getRandomValues(new Uint32Array(4))].join("-"), durable: true,
  };
  let result: PendingNoteUpdate;
  try {
    result = await transaction<PendingNoteUpdate>("readwrite", (store, finish) => {
      const read = store.get([userId, noteId]);
      read.onsuccess = () => {
        const existing = read.result as PendingNoteUpdate | undefined;
        const previous = existing?.revision === acknowledged.get(key) ? undefined : existing;
        const merged = {
          ...draft,
          payload: mergePayload(previous?.payload, mergePayload(fallbackQueue.get(key)?.payload, payload)),
        };
        store.put(merged);
        finish(merged);
      };
    });
    fallbackQueue.delete(key);
    acknowledged.delete(key);
  } catch {
    result = { ...draft, durable: false, payload: mergePayload(fallbackQueue.get(key)?.payload, payload) };
    fallbackQueue.set(key, result);
  }
  notifyQueueChanged(userId);
  return result;
};

export const getQueuedNoteUpdates = async (userId: string): Promise<PendingNoteUpdate[]> => {
  let stored: PendingNoteUpdate[] = [];
  try {
    stored = await transaction("readonly", (store, finish) => {
      const read = store.index("userId").getAll(userId);
      read.onsuccess = () => finish(read.result);
    });
  } catch {
    // In-memory edits remain available for the current tab.
  }
  const updates = new Map(stored
    .filter((draft) => acknowledged.get(keyFor(userId, draft.noteId)) !== draft.revision)
    .map((draft) => [draft.noteId, draft]));
  for (const draft of fallbackQueue.values()) {
    if (draft.userId !== userId) continue;
    const storedDraft = updates.get(draft.noteId);
    updates.set(draft.noteId, {
      ...draft,
      baseRevision: storedDraft?.revision,
      payload: mergePayload(storedDraft?.payload, draft.payload),
    });
  }
  return [...updates.values()].sort((a, b) => a.updatedAt - b.updatedAt);
};

export const acknowledgeNoteUpdate = async (draft: PendingNoteUpdate, savedAt?: string): Promise<void> => {
  const { userId, noteId, revision, durable } = draft;
  const key = keyFor(userId, noteId);
  if (fallbackQueue.get(key)?.revision === revision) fallbackQueue.delete(key);
  else if (savedAt && fallbackQueue.has(key)) fallbackQueue.get(key)!.payload.expected_updated_at = savedAt;
  const storedRevision = durable ? revision : draft.baseRevision;
  if (storedRevision) {
    try {
      await transaction("readwrite", (store, finish) => {
        const read = store.get([userId, noteId]);
        read.onsuccess = () => {
          if (read.result?.revision === storedRevision) store.delete([userId, noteId]);
          else if (savedAt && read.result) {
            const remaining = read.result as PendingNoteUpdate;
            remaining.payload.expected_updated_at = savedAt;
            store.put(remaining);
          }
          finish(undefined);
        };
      });
    } catch {
      acknowledged.set(key, storedRevision);
    }
  }
  notifyQueueChanged(userId);
};

export const listenForQueuedNoteChanges = (userId: string, listener: () => void) => {
  const ownEvent = (event: Event) => {
    if ((event as CustomEvent<string>).detail === userId) listener();
  };
  const otherTab = (event: MessageEvent<string>) => {
    if (event.data === userId) listener();
  };
  const activeChannel = getChannel();
  activeChannel?.addEventListener("message", otherTab);
  window.addEventListener(QUEUE_CHANGED_EVENT, ownEvent);
  return () => {
    activeChannel?.removeEventListener("message", otherTab);
    window.removeEventListener(QUEUE_CHANGED_EVENT, ownEvent);
  };
};

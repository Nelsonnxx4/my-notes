import { afterEach, describe, expect, it, vi } from "vitest";

import {
  acknowledgeNoteUpdate,
  getQueuedNoteUpdates,
  listenForQueuedNoteChanges,
  queueNoteUpdate,
} from "@/lib/offlineMutationQueue";

const account = "writer";
const noteId = "offline-note";

afterEach(async () => {
  for (const userId of [account, "other-writer"]) {
    for (const draft of await getQueuedNoteUpdates(userId)) {
      await acknowledgeNoteUpdate(draft);
    }
  }
});

describe("offline mutation queue", () => {
  it("merges pending fields and labels the memory fallback as temporary", async () => {
    await queueNoteUpdate(account, noteId, { title: "Draft" });
    await queueNoteUpdate(account, noteId, { content: "<p>Kept offline</p>" });

    expect(await getQueuedNoteUpdates(account)).toEqual([
      expect.objectContaining({
        noteId,
        durable: false,
        payload: { title: "Draft", content: "<p>Kept offline</p>" },
      }),
    ]);
  });

  it("does not acknowledge a newer revision when a previous write finishes", async () => {
    const first = await queueNoteUpdate(account, noteId, { title: "Earlier" });
    const latest = await queueNoteUpdate(account, noteId, { title: "Latest" });
    await acknowledgeNoteUpdate(first);
    expect(await getQueuedNoteUpdates(account)).toEqual([latest]);
    await acknowledgeNoteUpdate(latest);
    expect(await getQueuedNoteUpdates(account)).toEqual([]);
  });

  it("keeps the original server revision offline and advances it after an in-flight save", async () => {
    const original = "2026-01-01T00:00:00.000Z";
    const saved = "2026-01-02T00:00:00.000Z";
    const first = await queueNoteUpdate(account, noteId, { title: "First", expected_updated_at: original });
    await queueNoteUpdate(account, noteId, { title: "Second", expected_updated_at: saved });
    expect((await getQueuedNoteUpdates(account))[0].payload.expected_updated_at).toBe(original);
    await acknowledgeNoteUpdate(first, saved);
    expect((await getQueuedNoteUpdates(account))[0].payload).toEqual({ title: "Second", expected_updated_at: saved });
  });

  it("isolates queued edits and notifications across accounts", async () => {
    const listener = vi.fn();
    const stopListening = listenForQueuedNoteChanges(account, listener);
    try {
      const first = await queueNoteUpdate(account, noteId, { title: "Mine" });
      const second = await queueNoteUpdate("other-writer", noteId, { title: "Other writer" });
      expect(listener).toHaveBeenCalledOnce();

      await acknowledgeNoteUpdate(first);
      expect(listener).toHaveBeenCalledTimes(2);
      expect(await getQueuedNoteUpdates(account)).toEqual([]);
      expect(await getQueuedNoteUpdates("other-writer")).toEqual([second]);
    } finally {
      stopListening();
    }
  });
});

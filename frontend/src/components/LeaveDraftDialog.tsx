import { useEffect, useRef, useState } from "react";
import { useBlocker, useLocation, type Blocker } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { draftKey, readDraft, type EditorDraft } from "@/lib/editorDrafts";
import WorkspaceDialog from "./WorkspaceDialog";
import { primaryButton, secondaryButton } from "@/styles/buttons";

export function useEditorDraft(kind: "note" | "sketch") {
  const { user } = useAuth();
  const location = useLocation();
  const [session] = useState(() => {
    const requested =
      location.state?.editorDraftId ?? new URLSearchParams(location.search).get("draft");
    const stored =
      requested && user ? readDraft(draftKey(user.id, requested)) : null;
    const restored = stored && stored.kind === kind ? stored : null;
    const key = draftKey(
      user!.id,
      restored && requested ? requested : crypto.randomUUID(),
    );
    return {
      restored,
      key,
      original: restored ? JSON.stringify(restored) : null,
      route: location.pathname + location.search,
    };
  });
  const finished = useRef(false);
  const saved = useRef({ key: session.key, original: session.original });
  function clear() {
    const { key, original } = saved.current;
    if (original && localStorage.getItem(key) === original) localStorage.removeItem(key);
  }
  function store(draft: EditorDraft) {
    const concurrentChange =
      localStorage.getItem(saved.current.key) !== saved.current.original;
    const key = concurrentChange
      ? draftKey(user!.id, crypto.randomUUID())
      : saved.current.key;
    const original = JSON.stringify({ ...draft, savedAt: Date.now() });
    localStorage.setItem(key, original);
    saved.current = { key, original };
    if (window.location.pathname + window.location.search === session.route) {
      const editorDraftId = key.slice(key.lastIndexOf(":") + 1);
      window.history.replaceState(
        {
          ...window.history.state,
          usr: { ...window.history.state?.usr, editorDraftId },
        },
        "",
      );
    }
  }
  return {
    ...session,
    finished,
    clear,
    store,
    onCreated: () => {
      finished.current = true;
      try {
        clear();
      } catch {
        /* The note has already been saved to the server. */
      }
    },
  };
}

export function useDraftNavigation(
  session: Pick<ReturnType<typeof useEditorDraft>, "finished" | "route">,
  dirty: boolean,
  warnOnUnload = dirty,
) {
  const blocker = useBlocker(
    ({ nextLocation }) =>
      dirty &&
      !session.finished.current &&
      nextLocation.pathname !== "/settings" &&
      !nextLocation.pathname.startsWith("/auth/") &&
      nextLocation.pathname + nextLocation.search !== session.route,
  );
  useEffect(() => {
    if (!warnOnUnload) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (!session.finished.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [warnOnUnload, session.finished]);
  return blocker;
}

export default function LeaveDraftDialog({
  blocker,
  save,
  discard,
  kind,
  pending,
}: {
  blocker: Blocker;
  save: () => void | Promise<void>;
  discard?: () => void;
  kind: string;
  pending: boolean;
}) {
  const [message, setMessage] = useState("");
  const [working, setWorking] = useState(false);
  const stay = useRef<HTMLButtonElement>(null);
  if (blocker.state !== "blocked") return null;
  async function leave(action: () => void | Promise<void>) {
    if (blocker.state !== "blocked" || pending || working) return;
    setWorking(true);
    try {
      await action();
      blocker.proceed();
    } catch {
      setWorking(false);
      setMessage(
        "Couldn’t update the draft on this device. Keep editing or try again.",
      );
    }
  }
  const heading = discard
    ? "Save a draft before leaving?"
    : "Save changes before leaving?";
  return (
    <WorkspaceDialog
      title={heading}
      className="overscroll-contain max-sm:top-auto max-sm:bottom-[max(1rem,env(safe-area-inset-bottom))]"
      isOpen
      initialFocusRef={stay}
      onClose={() => {
        if (!working) blocker.reset?.();
      }}
    >
      <div className="space-y-4 p-5">
        <p className="text-xl font-semibold">{heading}</p>
        <p className="text-sm text-[var(--app-muted)]">
          {discard
            ? `Save this ${kind} on this device. You can reopen it from Drafts on Home.`
            : "Your changes will be kept with this note and synced when you’re online."}
        </p>
        {message && <p role="alert">{message}</p>}
        <div className="grid gap-2 sm:flex sm:flex-wrap">
          <button
            disabled={pending || working}
            className={primaryButton + " min-h-11 px-4"}
            onClick={() => void leave(save)}
          >
            {working
              ? "Saving…"
              : discard
                ? "Save draft and leave"
                : "Save and leave"}
          </button>
          <button
            ref={stay}
            disabled={working}
            className={secondaryButton + " min-h-11 px-4"}
            onClick={() => blocker.reset?.()}
          >
            Keep editing
          </button>
          {discard && (
            <button
              disabled={pending || working}
              className="min-h-11 px-2 text-[var(--app-negative)]"
              onClick={() => void leave(discard)}
            >
              Discard draft
            </button>
          )}
        </div>
      </div>
    </WorkspaceDialog>
  );
}

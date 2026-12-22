import { useEffect, useRef, useState } from "react";
import { ChevronDown, FileText, Pencil, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { draftKey, listDrafts } from "@/lib/editorDrafts";
import { secondaryButton } from "@/styles/buttons";
import WorkspaceDialog from "./WorkspaceDialog";

const previewCount = 3;

export default function DraftList({ userId }: { userId: string }) {
  const [drafts, setDrafts] = useState(() => listDrafts(userId));
  const [expanded, setExpanded] = useState(false);
  const [selection, setSelection] = useState<{
    key: string;
    title: string;
    snapshot: string;
  } | null>(null);
  const [error, setError] = useState("");
  const cancel = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const update = (event: StorageEvent) => {
      if (event.key === null || event.key.startsWith(draftKey(userId, ""))) {
        setDrafts(listDrafts(userId));
      }
    };
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, [userId]);

  function choose(key: string, title: string) {
    setError("");
    try {
      const snapshot = localStorage.getItem(key);
      if (snapshot === null) setDrafts(listDrafts(userId));
      else setSelection({ key, title, snapshot });
    } catch {
      setError("Couldn’t access this draft on your device. Try again.");
    }
  }

  function discard() {
    if (!selection) return;
    setError("");
    try {
      const current = localStorage.getItem(selection.key);
      if (current === selection.snapshot)
        localStorage.removeItem(selection.key);
      else if (current !== null)
        setError(
          "This draft changed in another tab. Review it before discarding.",
        );
      setSelection(null);
      setDrafts(listDrafts(userId));
    } catch {
      setError("Couldn’t discard this draft. Try again.");
    }
  }

  function closeConfirmation() {
    setSelection(null);
    setError("");
  }

  if (!drafts.length && !selection) return null;
  return (
    <section aria-label="Drafts" className="mb-5">
      <h2 className="mb-2 text-base font-semibold">Drafts</h2>
      {error && !selection && <p role="alert">{error}</p>}
      <ul id="home-drafts">
        {(expanded ? drafts : drafts.slice(0, previewCount)).map((draft) => {
          const Icon = draft.kind === "sketch" ? Pencil : FileText;
          return (
            <li
              key={draft.key}
              className="flex items-center gap-2 border-b border-[var(--app-rule)]"
            >
              <Link
                to={draft.href}
                className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-lg py-2 hover:bg-[var(--app-raised)] active:bg-[var(--app-active)]"
              >
                <Icon
                  aria-hidden="true"
                  size={18}
                  className="shrink-0 text-[var(--app-muted)]"
                />
                <span className="min-w-0 flex-1 truncate">{draft.title}</span>
                <span className="text-sm text-[var(--app-focus)]">Resume</span>
                <span className="sr-only">{draft.kind}</span>
              </Link>
              <button
                type="button"
                aria-label={"Discard " + draft.title}
                className="grid size-11 shrink-0 place-items-center rounded-lg text-[var(--app-muted)] hover:bg-[var(--app-raised)]"
                onClick={() => choose(draft.key, draft.title)}
              >
                <Trash2 aria-hidden="true" size={17} />
              </button>
            </li>
          );
        })}
      </ul>
      {drafts.length > previewCount && (
        <button
          type="button"
          aria-controls="home-drafts"
          aria-expanded={expanded}
          className="inline-flex items-center gap-1.5 min-h-11 text-sm font-medium text-[var(--app-focus)] hover:underline"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Show fewer drafts" : `Show all ${drafts.length} drafts`}
          <ChevronDown className="disclosure-chevron" size={15} aria-hidden="true" />
        </button>
      )}
      {selection && (
        <WorkspaceDialog
          title="Discard draft?"
          isOpen
          initialFocusRef={cancel}
          className="overscroll-contain max-sm:top-auto max-sm:bottom-[max(1rem,env(safe-area-inset-bottom))]"
          onClose={closeConfirmation}
        >
          <div className="space-y-4 p-5">
            <p className="text-xl font-semibold">Discard draft?</p>
            <p className="wrap-anywhere">
              “{selection.title}” will be removed from this device.
            </p>
            {error && <p role="alert">{error}</p>}
            <div className="grid gap-2 sm:flex">
              <button
                type="button"
                ref={cancel}
                className={secondaryButton + " min-h-11 px-4"}
                onClick={closeConfirmation}
              >
                Keep draft
              </button>
              <button
                type="button"
                className="min-h-11 rounded-lg px-4 text-[var(--app-negative)] hover:bg-[var(--app-danger-soft)]"
                onClick={discard}
              >
                Discard draft
              </button>
            </div>
          </div>
        </WorkspaceDialog>
      )}
    </section>
  );
}

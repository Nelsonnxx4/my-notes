import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import type { Editor } from "@tiptap/react";
import { Sparkles, X } from "lucide-react";
import WorkspaceDialog from "@/components/WorkspaceDialog";
import {
  editorMetadataAction,
  primaryButton,
  secondaryButton,
} from "@/styles/buttons";
import api from "@/api/axios";
import { usePreferences } from "@/contexts/Preferences";
import { errorMessage } from "@/api/workspace.api";

export function WritingAssistant({ editor }: { editor: Editor | null }) {
  const [open, setOpen] = useState(false);
  const {prefs}=usePreferences();
  if(!prefs.writing || !prefs.showAssistant) return null;
  return (
    <>
      <button
        type="button"
        disabled={!editor}
        className={editorMetadataAction}
        onClick={() => setOpen(true)}
      >
        <Sparkles size={16} />
        Writing assistant
      </button>
      {open && editor && (
        <WorkspaceDialog
          title="Writing assistant"
          isOpen
          onClose={() => setOpen(false)}
        >
          <div className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold">Writing assistant</h2>
              <button
                className="grid size-10 place-items-center"
                aria-label="Close assistant"
                onClick={() => setOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <AssistantPanel editor={editor} close={() => setOpen(false)} />
          </div>
        </WorkspaceDialog>
      )}
    </>
  );
}

const field =
  "mt-1 block w-full rounded-xl border border-[var(--app-control)] bg-[var(--app-surface)] p-3";
export function AssistantPanel({
  editor,
  memoId,
  close,
}: {
  editor: Editor;
  memoId?: string;
  close: () => void;
}) {
  const [action, setAction] = useState("summarize");
  const [language, setLanguage] = useState("");
  const [text, setText] = useState(() => {
    if (memoId) return "";
    const { from, to, empty } = editor.state.selection;
    return empty
      ? editor.getText()
      : editor.state.doc.textBetween(from, to, "\n");
  });
  const [result, setResult] = useState("");
  const [failed, setFailed] = useState(false);
  const generate = useMutation({
    mutationFn: async () => {
      const response = await api.post<{ text: string }>(
        memoId ? "/assistant/transcribe/" + memoId : "/assistant/write",
        memoId ? {} : { text, action, language },
        { timeout: memoId ? 120000 : 65000 },
      );
      const value = response.data?.text;
      if (typeof value !== "string" || !value.trim()) throw new Error();
      return value.trim();
    },
    onSuccess: (value) => {
      setResult(value);
      setFailed(false);
    },
  });
  function append() {
    // Insert text nodes, never parse model output as HTML.
    const paragraphs = result
      .trim()
      .split(/\r?\n/)
      .map((line) => ({
        type: "paragraph",
        content: line ? [{ type: "text", text: line }] : [],
      }));
    if (
      !editor.isDestroyed &&
      editor
        .chain()
        .focus()
        .insertContentAt(editor.state.doc.content.size, paragraphs)
        .run()
    )
      close();
    else setFailed(true);
  }
  return (
    <section className="space-y-3 text-sm">
      {!memoId && (
        <>
          <label className="block">
            Writing task
            <select
              className={field}
              disabled={generate.isPending}
              value={action}
              onChange={(e) => setAction(e.target.value)}
            >
              <option value="summarize">Summarize</option>
              <option value="proofread">Fix spelling and grammar</option>
              <option value="expand">Expand ideas</option>
              <option value="actions">Extract action items</option>
              <option value="translate">Translate</option>
            </select>
          </label>
          {action === "translate" && (
            <label className="block">
              Target language
              <input
                className={field}
                value={language}
                maxLength={60}
                onChange={(e) => setLanguage(e.target.value)}
              />
            </label>
          )}
          <label className="block">
            Text to send
            <textarea
              className={field}
              rows={5}
              value={text}
              disabled={generate.isPending}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          {text.length > 16000 && (
            <p role="alert">Shorten the text to 16,000 characters or fewer.</p>
          )}
        </>
      )}
      <p className="text-[var(--app-muted)]">
        {memoId
          ? "The transcript may contain mistakes. Please review it before adding it to your note."
          : "Leave out sensitive information. Review the suggestion before adding it to your note."}
      </p>
      <button
        type="button"
        className={secondaryButton + " min-h-11 px-4"}
        disabled={
          generate.isPending || (memoId !== undefined && !!generate.data) ||
          (!memoId &&
            (!text.trim() ||
              text.length > 16000 ||
              (action === "translate" && !language.trim())))
        }
        onClick={() => generate.mutate()}
      >
        {generate.isPending
          ? (memoId ? "Transcribing…" : "Working…")
          : memoId
            ? (generate.data ? "Transcribed" : "Transcribe memo")
            : "Generate"}
      </button>
      {generate.isError && (
        <p role="alert">
          {errorMessage(
            generate.error,
            memoId ? "We couldn't transcribe this memo. Please try again." : "Could not reach the assistant. Try again.",
          )}
        </p>
      )}
      {generate.data && (
        <>
          <label className="block">
            {memoId ? "Transcript" : "Suggestion"}
            <textarea
              className={field}
              rows={6}
              value={result}
              onChange={(e) => setResult(e.target.value)}
            />
          </label>
          <button
            type="button"
            className={primaryButton + " min-h-11 px-4"}
            disabled={!result.trim() || generate.isPending}
            onClick={append}
          >
            Append to note
          </button>
          {failed && (
            <p role="alert">Could not insert text. Copy it before closing.</p>
          )}
        </>
      )}
    </section>
  );
}

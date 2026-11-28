import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import type { Editor } from "@tiptap/react";
import type { Note, UpdateNotePayload } from "@/types";

import EditorHeader from "@/components/editor/EditorHeader";
import NoteTitleInput from "@/components/editor/NoteTitleInput";
import NoteContentEditor from "@/components/editor/NoteContentEditor";
import EditorToolbar from "@/components/editor/EditorToolbar";
import ColorPicker from "@/components/editor/ColorPicker";
import { useNote } from "@/hooks/queries/useNotes";
import { useAutoSaveNote } from "@/hooks/mutations/useAutoSaveNote";
import { useAppearance } from "@/contexts/AppearanceContext";
import { useAuth } from "@/contexts/AuthContext";
import { getQueuedNoteUpdates } from "@/lib/offlineMutationQueue";

function parseStats(html: string) {
  const text =
    new DOMParser().parseFromString(html, "text/html").body.textContent ?? "";
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const lines = Math.max(
    1,
    (html.match(/<br|<\/p>|<\/li>|<\/h[1-6]>/gi) ?? []).length + 1,
  );
  return { words, chars: text.length, lines };
}

function NoteLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--app-ground)]" aria-busy="true">
      <Loader2 aria-hidden="true" className="motion-safe:animate-spin text-[var(--app-muted)]" size={28} />
      <span className="sr-only">Loading note</span>
    </main>
  );
}

function NoteEditor({
  note, draft, noteId,
}: {
  note: Note;
  draft: UpdateNotePayload;
  noteId: string;
}) {
  const { save, isSaving } = useAutoSaveNote();
  const { showWordCount, lineNumbers } = useAppearance();
  const [title, setTitle] = useState(draft.title ?? note.title);
  const [initialContent] = useState(draft.content ?? note.content ?? "");
  const [bgColor, setBgColor] = useState("#FFFFFF");
  const [stats, setStats] = useState(() => parseStats(initialContent));
  const [editor, setEditor] = useState<Editor | null>(null);

  return (
    <main
      className="min-h-screen bg-[var(--app-ground)] pb-32 pt-20 lg:pb-20 lg:pt-28"
      style={{
        backgroundColor: bgColor === "#FFFFFF" ? undefined
          : "color-mix(in srgb, " + bgColor + " 12%, var(--app-ground))",
      }}
    >
      <EditorHeader isSaving={isSaving} note={note} />

      <div className="mx-auto max-w-4xl px-5">
        <ColorPicker value={bgColor} onChange={setBgColor} />
        <NoteTitleInput value={title} onChange={(value) => {
          setTitle(value);
          void save(noteId, { title: value });
        }} />
        <NoteContentEditor
          defaultContent={initialContent}
          onEditorReady={setEditor}
          onChange={(html) => {
            setStats(parseStats(html));
            void save(noteId, { content: html });
          }}
        />

        {(showWordCount || lineNumbers) && (
          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[var(--app-rule)] pt-3 text-xs text-[var(--app-muted)]">
            {showWordCount && (
              <>
                <span>{stats.words} {stats.words === 1 ? "word" : "words"}</span>
                <span>{stats.chars} {stats.chars === 1 ? "char" : "chars"}</span>
              </>
            )}
            {lineNumbers && <span>{stats.lines} {stats.lines === 1 ? "line" : "lines"}</span>}
          </div>
        )}
      </div>

      <EditorToolbar editor={editor} />
    </main>
  );
}

function NoteDetails({ noteId }: { noteId: string }) {
  const { data: note, isLoading, isError, refetch } = useNote(noteId);
  const { user } = useAuth();
  const userId = user?.id;
  const [draft, setDraft] = useState<UpdateNotePayload | null>(null);

  useEffect(() => {
    if (!userId) {
      setDraft({});
      return;
    }
    let active = true;
    void getQueuedNoteUpdates(userId).then((updates) => {
      if (active) setDraft(updates.find((update) => update.noteId === noteId)?.payload ?? {});
    });
    return () => { active = false; };
  }, [noteId, userId]);

  if (isLoading || draft === null) return <NoteLoading />;

  if (!note) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--app-ground)] p-5 text-[var(--app-muted)]">
        <p>{isError ? "Could not load this note." : "Note not found."}</p>
        {isError && <button className="secondary-button px-4 py-2" type="button" onClick={() => void refetch()}>Retry</button>}
      </main>
    );
  }

  return <NoteEditor noteId={noteId} note={note} draft={draft} />;
}

export default function NoteDetailsPage() {
  const { id } = useParams<{ id: string }>();
  return id ? <NoteDetails key={id} noteId={id} /> : null;
}

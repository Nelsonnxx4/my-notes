import LoadingSkeleton from "@/components/LoadingSkeleton";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { SpiralNotebook } from "trazo-stickers";
import {
  noteFonts,
  readNoteDocument,
  writeNoteDocument,
} from "@/lib/noteDocument";
import { sanitizeNoteHtml } from "@/lib/sanitizeHtml";
import { colorOptions } from "@/constant/colorPickerOptions";
import { usePreferences } from "@/contexts/Preferences";
import { secondaryButton } from "@/styles/buttons";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { Editor } from "@tiptap/react";
import type { Note, UpdateNotePayload } from "@/types";

import EditorHeader from "@/components/editor/EditorHeader";
import ShareNote from "@/components/editor/ShareNote";
import { ReminderButton } from "@/components/Reminders";
import { WritingAssistant } from "@/components/editor/Assistant";
import VoiceMemo from "@/components/editor/VoiceMemo";
import NoteTitleInput from "@/components/editor/NoteTitleInput";
import TagSelector from "@/components/editor/TagSelector";
import NoteContentEditor from "@/components/editor/NoteContentEditor";
import EditorToolbar from "@/components/editor/EditorToolbar";
import ColorPicker from "@/components/editor/ColorPicker";
import { useNote, useNotes } from "@/hooks/queries/useNotes";
import { useAutoSaveNote } from "@/hooks/mutations/useAutoSaveNote";
import { useAppearance } from "@/contexts/AppearanceContext";
import useMediaQuery from "@/hooks/useMediaQuery";
import { useAuth } from "@/contexts/AuthContext";
import { getQueuedNoteUpdates } from "@/lib/offlineMutationQueue";
import LeaveDraftDialog, { useDraftNavigation } from "@/components/LeaveDraftDialog";
import { useSyncStatus } from "@/contexts/SyncStatusContext";

const parseStats = (html: string) => {
  const text =
    new DOMParser().parseFromString(html, "text/html").body.textContent ?? "";
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const lines = Math.max(
    1,
    (html.match(/<br|<\/p>|<\/li>|<\/h[1-6]>/gi) ?? []).length + 1,
  );
  return { words, chars: text.length, lines };
};


const NoteEditor = ({
  note,
  draft,
  noteId,
  loadLatest,
}: {
  note: Note;
  draft: UpdateNotePayload;
  noteId: string;
  loadLatest: () => void;
}) => {
  const { save: persist, isSaving } = useAutoSaveNote();
  const { state: syncState, flush } = useSyncStatus();
  const { user } = useAuth();
  const finished = useRef(false);
  const edits = useRef<UpdateNotePayload>({});
  const base = useRef(draft.expected_updated_at ?? note.updatedAt);
  const documentFields = useRef({ title: draft.title ?? note.title, content: draft.content ?? note.content ?? "" });
  useEffect(() => {
    const saved = (event: Event) => {
      const result = (event as CustomEvent<Note>).detail;
      if (result.id === noteId && result.userId === user?.id) base.current = result.updatedAt;
    };
    window.addEventListener("notlify:note-acknowledged", saved);
    return () => window.removeEventListener("notlify:note-acknowledged", saved);
  }, [noteId, user?.id]);
  const writes = useRef(new Set<Promise<void>>());
  const [writeFailed, setWriteFailed] = useState(false);
  useEffect(() => {
    if (syncState === "saved" && !writeFailed && !writes.current.size) edits.current = {};
  }, [syncState, writeFailed]);
  const save = (id: string, changes: UpdateNotePayload) => {
    if (changes.title !== undefined) documentFields.current.title = changes.title;
    if (changes.content !== undefined) documentFields.current.content = changes.content;
    const payload = { ...documentFields.current, ...changes, expected_updated_at: base.current };
    Object.assign(edits.current, payload);
    const write = persist(id, payload);
    writes.current.add(write);
    void write.catch(() => setWriteFailed(true)).finally(() => writes.current.delete(write));
  };
  const blocker = useDraftNavigation({ route: "/notes/" + noteId, finished },
    writeFailed || (Object.keys(edits.current).length > 0 && !["saved", "offline"].includes(syncState)),
    writeFailed || (Object.keys(edits.current).length > 0 && syncState === "temporary"));
  const keepChanges = async () => {
    const results = await Promise.allSettled([...writes.current]);
    if (writeFailed || results.some(result => result.status === "rejected") || syncState === "temporary") await persist(noteId, edits.current);
    const queued = user && (await getQueuedNoteUpdates(user.id)).find(row => row.noteId === noteId);
    if (queued && !queued.durable) {
      await flush();
      if ((await getQueuedNoteUpdates(user!.id)).some(row => row.noteId === noteId && !row.durable)) throw new Error("Draft storage unavailable");
    }
  };
  const { showWordCount, lineNumbers } = useAppearance();
  const [title, setTitle] = useState(draft.title ?? note.title);
  const [tagIds, setTagIds] = useState(() => draft.tag_ids ?? note.tags.map(tag => tag.id));
  const [initial] = useState(() =>
    readNoteDocument(draft.content ?? note.content ?? ""),
  );
  const draftDocument = useRef({ ...initial });
  const [font, setFont] = useState(initial.font);
  const [showList, setShowList] = useState(true);
  const wideViewport = useMediaQuery("(min-width: 80rem)");
  const listVisible = showList && wideViewport;
  const { data: notes } = useNotes(undefined, listVisible);
  const listItems = useMemo(() => listVisible ? (notes ?? []).map(item => {
    const fragment = document.createElement("template");
    fragment.innerHTML = sanitizeNoteHtml((item.content ?? "").replace(/<\/(p|li|div)>|<br\s*\/?>/gi, "$& "));
    return { ...item, excerpt: fragment.content.textContent?.trim() };
  }) : [], [listVisible, notes]);
  const {prefs}=usePreferences();
  const [pageColor, setBgColor] = useState<string>();
  const bgColor=pageColor??prefs.background;
  const [stats, setStats] = useState(() => parseStats(initial.html));
  const [editor, setEditor] = useState<Editor | null>(null);

  return (
    <main
      className="flex min-h-svh flex-col bg-[var(--app-ground)] pb-20 pt-14 min-[1101px]:pb-2"
    >
      <div className={`mx-auto grid w-full max-w-[110rem] flex-1 gap-2 md:p-2 ${showList ? "xl:grid-cols-[minmax(14rem,24%)_minmax(0,1fr)]" : ""}`}>
        <aside
          aria-label="Notebook notes"
          id="notebook-list" className={`hidden self-start px-2 xl:sticky xl:top-16 xl:max-h-[calc(100svh-4rem)] xl:overflow-y-auto ${showList ? "xl:block" : ""}`}
        >
          <Link
            to="/notes"
            className="my-4 flex items-center gap-2 font-semibold"
          >
            <SpiralNotebook size={28} /> All notes <span className="text-xs font-normal text-[var(--app-muted)]">{listItems.length}</span>
          </Link>
          {listItems.map((item) => (
            <Link
              key={item.id}
              to={`/notes/${item.id}`}
              aria-current={item.id === noteId ? "page" : undefined}
              className="block rounded-xl border border-transparent px-3 py-3.5 hover:bg-[var(--app-raised)] aria-[current=page]:border-[var(--app-border)] aria-[current=page]:bg-[var(--app-surface)]"
            >
              <time className="block text-xs text-[var(--app-muted)]" dateTime={item.updatedAt}>{new Date(item.updatedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</time>
              <span className="mt-1 block truncate text-sm font-semibold">{item.title || "Untitled note"}</span>
              <span className="line-clamp-2 break-words text-xs leading-5 text-[var(--app-muted)]">{item.excerpt}</span>
            </Link>
          ))}
        </aside>
        <section className={`flex min-w-0 flex-col lg:rounded-xl lg:border lg:border-[var(--app-border)] lg:shadow-sm ${bgColor === "#FFFFFF" ? "bg-[var(--app-surface)]" : colorOptions.find(option => option.value === bgColor)?.surface}`}>
          <EditorHeader isSaving={isSaving} note={note} onDeleted={() => { finished.current = true; }}>
            <button type="button" aria-label="Show notebook list" aria-controls="notebook-list" aria-expanded={showList} onClick={() => setShowList(!showList)} className="hidden size-10 place-items-center rounded-md hover:bg-[var(--app-raised)] xl:grid">{showList ? <PanelLeftClose size={17} /> : <PanelLeftOpen size={17} />}</button>
          </EditorHeader>

          <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-[var(--mobile-gutter,1.25rem)] pb-3">
            {Date.parse(note.updatedAt) > Date.parse(base.current) && syncState === "saved" && !Object.keys(edits.current).length && !draft.expected_updated_at && !writes.current.size && !writeFailed && (
              <p role="status" className="mb-3 rounded-lg bg-[var(--app-raised)] px-3 text-sm">
                A newer version is available. <button type="button" className="min-h-11 font-semibold underline" onClick={loadLatest}>Load updated note</button>
              </p>
            )}
            <TagSelector selected={tagIds} attached={note.tags} onChange={ids => {
              setTagIds(ids);
              void save(noteId, { tag_ids: ids });
            }} />
            <div className="flex flex-wrap items-center gap-x-4">
              <VoiceMemo id={noteId} owner editor={editor} />
              <ShareNote id={noteId} />
              <ReminderButton noteId={noteId} label={note.title} />
              <WritingAssistant editor={editor} />
            </div>
            <details className="mb-2 text-xs text-[var(--app-muted)]"><summary className="w-fit cursor-pointer rounded py-2">Page colour</summary><ColorPicker value={bgColor} onChange={setBgColor} /></details>
            <EditorToolbar
              editor={editor}
              font={font}
              onFontChange={(next) => {
                draftDocument.current.font = next;
                setFont(next);
                void save(noteId, {
                  content: writeNoteDocument(next, draftDocument.current.html),
                });
              }}
            />
            <div className={"flex flex-1 flex-col [&>div]:flex [&>div]:flex-1 [&_.tiptap]:flex-1 " + noteFonts[font].className}>
              <NoteTitleInput
                value={title}
                onChange={(value) => {
                  setTitle(value);
                  void save(noteId, { title: value });
                }}
              />
              <NoteContentEditor
                defaultContent={initial.html}
                onEditorReady={setEditor}
                onChange={(html) => {
                  setStats(parseStats(html));
                  draftDocument.current.html = html;
                  void save(noteId, {
                    content: writeNoteDocument(
                      draftDocument.current.font,
                      html,
                    ),
                  });
                }}
              />
            </div>
            {(showWordCount || lineNumbers) && (
              <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[var(--app-rule)] pt-3 text-xs text-[var(--app-muted)]">
                {showWordCount && (
                  <>
                    <span>
                      {stats.words} {stats.words === 1 ? "word" : "words"}
                    </span>
                    <span>
                      {stats.chars} {stats.chars === 1 ? "char" : "chars"}
                    </span>
                  </>
                )}
                {lineNumbers && (
                  <span>
                    {stats.lines} {stats.lines === 1 ? "line" : "lines"}
                  </span>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
      {blocker.state === "blocked" && <LeaveDraftDialog kind="note" blocker={blocker} save={keepChanges} pending={false} />}
    </main>
  );
};

const NoteDetails = ({ noteId }: { noteId: string }) => {
  const { data: note, isLoading, isPaused, isError, refetch } = useNote(noteId);
  const { user } = useAuth();
  const userId = user?.id;
  const [draft, setDraft] = useState<UpdateNotePayload | null>(null);
  const [editorVersion, setEditorVersion] = useState(0);

  useEffect(() => {
    if (!userId) {
      setDraft({});
      return;
    }
    let active = true;
    void getQueuedNoteUpdates(userId).then((updates) => {
      if (active)
        setDraft(
          updates.find((update) => update.noteId === noteId)?.payload ?? {},
        );
    });
    return () => {
      active = false;
    };
  }, [noteId, userId]);

  if (isLoading || draft === null) return <LoadingSkeleton label="Loading note" shape="editor" className="mx-auto max-w-5xl px-4 pt-20" />;

  if (!note) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--app-ground)] p-5 text-[var(--app-muted)]">
        <SpiralNotebook aria-hidden="true" size={76} />
        <p>{isPaused ? "Connect to the internet to open this note." : isError ? "Could not load this note." : "Note not found."}</p>
        {!isPaused && !isError && <Link className={secondaryButton + " px-4 py-2"} to="/create">Create a note</Link>}
        {isError && (
          <button
            className={secondaryButton + " px-4 py-2"}
            type="button"
            onClick={() => void refetch()}
          >
            Retry
          </button>
        )}
      </main>
    );
  }

  return <NoteEditor key={editorVersion} noteId={noteId} note={note} draft={draft} loadLatest={() => {
    setDraft({});
    setEditorVersion(version => version + 1);
  }} />;
};

const NoteDetailsPage = () => {
  const { id } = useParams<{ id: string }>();
  const [generation, setGeneration] = useState(0);
  useEffect(() => {
    const reload = (event: Event) => {
      if ((event as CustomEvent<string>).detail === id) setGeneration(value => value + 1);
    };
    window.addEventListener("notlify:conflict-resolved", reload);
    return () => window.removeEventListener("notlify:conflict-resolved", reload);
  }, [id]);
  return id ? <NoteDetails key={id + generation} noteId={id} /> : null;
};

export default NoteDetailsPage;

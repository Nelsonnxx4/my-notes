import EmptyStateArt from "@/components/EmptyStateArt";
import { useEffect, useState } from "react";
import { Link, useBlocker, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import type { Editor } from "@tiptap/react";
import { ArrowLeft } from "lucide-react";
import {
  errorMessage,
  getShared,
  listShared,
  saveShared,
  type SharedDocument,
} from "@/api/workspace.api";
import { useAuth } from "@/contexts/AuthContext";
import { noteFonts, readNoteDocument, writeNoteDocument } from "@/lib/noteDocument";
import { sanitizeNoteHtml } from "@/lib/sanitizeHtml";
import { editorMetadataAction, primaryButton, secondaryButton } from "@/styles/buttons";
import WorkspaceDialog from "@/components/WorkspaceDialog";
import NoteContentEditor from "@/components/editor/NoteContentEditor";
import NoteTitleInput from "@/components/editor/NoteTitleInput";
import EditorToolbar from "@/components/editor/EditorToolbar";
import NotePreview from "@/components/NotePreview";
import VoiceMemo from "@/components/editor/VoiceMemo";

const button = secondaryButton + " min-h-11 px-3";
function SharedEditor({
  original,
  close,
  saved,
}: {
  original: SharedDocument;
  close: () => void;
  saved: (doc: SharedDocument) => void;
}) {
  const [base, setBase] = useState(original.updatedAt);
  const [initial] = useState(() => readNoteDocument(original.content ?? ""));
  const [html, setHtml] = useState(initial.html);
  const [font, setFont] = useState(initial.font);
  const [title, setTitle] = useState(original.title);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const dirty = title !== original.title || html !== initial.html || font !== initial.font;
  const navigation = useBlocker(
    ({ nextLocation }) => dirty && !nextLocation.pathname.startsWith("/auth/"),
  );
  const save = useMutation({
    mutationFn: () =>
      saveShared({ ...original, title, content: writeNoteDocument(font, html), updatedAt: base }),
    onSuccess: saved,
  });
  const conflict = isAxiosError(save.error) && save.error.response?.status === 409;
  const latest = useQuery({
    queryKey: ["shared-conflict", original.id, base],
    queryFn: () => getShared(original.id),
    enabled: conflict,
    staleTime: 0,
    gcTime: 0,
  });
  function requestClose() {
    if (save.isPending) return;
    if (dirty) setConfirmClose(true);
    else close();
  }
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  return (
    <WorkspaceDialog
      title="Edit shared note"
      isOpen
      onClose={requestClose}
      className="max-w-3xl [&_[data-note-toolbar]]:static"
    >
      <div className="space-y-4 p-5">
        <h2 className="text-xl font-semibold">Edit shared note</h2>
        <div hidden={save.isPending}>
          <EditorToolbar editor={editor} font={font} onFontChange={setFont} />
          <div className={noteFonts[font].className}>
            <NoteTitleInput value={title} onChange={setTitle} />
            <NoteContentEditor
              defaultContent={initial.html}
              onChange={setHtml}
              onEditorReady={setEditor}
            />
          </div>
        </div>
        {conflict ? (
          <section className="space-y-2 rounded-lg bg-[var(--app-raised)] p-3">
            <h3 className="font-semibold">Another edit was saved</h3>
            <p>
              Compare the latest version below with your draft above. Combine the changes you want to
              keep.
            </p>
            {latest.isError ? (
              <button className={button} onClick={() => latest.refetch()}>
                Retry loading latest version
              </button>
            ) : latest.data ? (
              <>
                <NotePreview {...latest.data.note} />
                {latest.data.canEdit && (
                  <button
                    className={button}
                    onClick={() => {
                      setBase(latest.data.note.updatedAt);
                      save.reset();
                    }}
                  >
                    I’ve reviewed this version
                  </button>
                )}
              </>
            ) : (
              <p>Loading latest version…</p>
            )}
          </section>
        ) : (
          save.isError && (
            <p role="alert">{errorMessage(save.error, "Couldn’t save. Your draft is still open.")}</p>
          )
        )}
        <div className="flex flex-wrap gap-2">
          <button
            className={primaryButton + " min-h-11 px-4"}
            disabled={!dirty || !title.trim() || conflict || save.isPending}
            onClick={() => save.mutate()}
          >
            {save.isPending ? "Saving…" : "Save changes"}
          </button>
          <button className={button} disabled={save.isPending} onClick={requestClose}>
            Cancel
          </button>
        </div>
        {(confirmClose || navigation.state === "blocked") && (
          <div className="flex flex-wrap items-center gap-2">
            <p>Discard your edits?</p>
            <button
              className={button}
              onClick={() => {
                navigation.reset?.();
                setConfirmClose(false);
              }}
            >
              Keep editing
            </button>
            <button
              className={button}
              disabled={save.isPending}
              onClick={() => {
                if (navigation.state === "blocked") navigation.proceed();
                else close();
              }}
            >
              Discard edits
            </button>
          </div>
        )}
      </div>
    </WorkspaceDialog>
  );
}

function SharedReader({ id, account }: { id: string; account: string }) {
  const client = useQueryClient();
  const key = ["shared-note", account, id];
  const result = useQuery({ queryKey: key, queryFn: () => getShared(id), staleTime: 0, retry: false });
  const [editing, setEditing] = useState<SharedDocument | null>(null);
  const [notice, setNotice] = useState("");
  const note = result.data?.note;
  const doc = readNoteDocument(note?.content ?? "");
  return (
    <>
      <Link className={editorMetadataAction} to="/shared">
        <ArrowLeft size={16} />
        Shared with me
      </Link>
      {result.isError ? (
        <p role="alert">
          {errorMessage(result.error, "Couldn’t open this shared note.")}{" "}
          <button className={button} onClick={() => result.refetch()}>
            Retry
          </button>
        </p>
      ) : !note ? (
        <p role="status">Loading note…</p>
      ) : (
        <>
          <h1 className="my-3 break-words text-3xl font-semibold">{note.title}</h1>
          <div className="mb-4 flex flex-wrap items-center gap-4 border-b border-[var(--app-rule)] pb-2">
            {result.data?.canEdit ? (
              <button
                className={editorMetadataAction}
                onClick={() => {
                  setNotice("");
                  setEditing(note);
                }}
              >
                Edit shared note
              </button>
            ) : (
              <span className="text-sm text-[var(--app-muted)]">View only</span>
            )}
            {result.data?.includeAudio!==false && <VoiceMemo id={id} />}
            <button
              className={editorMetadataAction}
              disabled={result.isFetching}
              onClick={() => result.refetch()}
            >
              Refresh
            </button>
          </div>
          <article
            aria-label="Shared note content"
            className={
              noteFonts[doc.font].className +
              " space-y-3 break-words leading-7 [&_img]:max-w-full [&_ul]:list-disc [&_ol]:list-decimal [&_li]:ms-5"
            }
            dangerouslySetInnerHTML={{ __html: sanitizeNoteHtml(doc.html) }}
          />
        </>
      )}
      <p role="status" className="mt-3 text-sm">
        {notice}
      </p>
      {editing && (
        <SharedEditor
          original={editing}
          close={() => setEditing(null)}
          saved={(updated) => {
            client.setQueryData(key, { canEdit: true, note: updated });
            void client.invalidateQueries({ queryKey: ["shared-list", account] });
            setEditing(null);
            setNotice("Changes saved.");
          }}
        />
      )}
    </>
  );
}
function SharedList({ account }: { account: string }) {
  const notes = useQuery({ queryKey: ["shared-list", account], queryFn: listShared, staleTime: 0 });
  return (
    <>
      <h1 className="mb-5 mobile-page-title text-3xl font-semibold">Shared with me</h1>
      {notes.isError ? (
        <p role="alert">
          Couldn’t load shared notes.{" "}
          <button className={button} onClick={() => notes.refetch()}>
            Retry
          </button>
        </p>
      ) : notes.isPending ? (
        <p role="status">Loading shared notes…</p>
      ) : !notes.data.length ? (
        <div className="empty-collection">
          <EmptyStateArt scene="shared" />
          <h2>No shared notes yet</h2>
          <p className="mt-2 max-w-sm text-sm text-[var(--app-muted)]">Notes appear here when someone shares one with your account email.</p>
        </div>
      ) : (
        <ul>
          {notes.data.map(({ note, canEdit }) => (
            <li key={note.id} className="border-b border-[var(--app-rule)]">
              <Link
                to={"/shared/" + note.id}
                className="block rounded-lg px-2 py-3 hover:bg-[var(--app-raised)]"
              >
                <span className="block break-words font-semibold">{note.title}</span>
                <span className="break-all text-sm text-[var(--app-muted)]">
                  {note.user.email} · {canEdit ? "Can edit" : "Can view"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function SharedNotesPage() {
  const { id } = useParams();
  const account = useAuth().user!.id;
  return (
    <main className="mobile-workspace-page mx-auto min-h-svh w-full max-w-3xl px-5 pt-20 pb-28">
      {id ? (
        <SharedReader key={account + id} id={id} account={account} />
      ) : (
        <SharedList account={account} />
      )}
    </main>
  );
}

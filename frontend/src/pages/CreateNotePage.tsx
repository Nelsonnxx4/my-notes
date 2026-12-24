import { OpenBook, SpiralNotebook } from "trazo-stickers";
import LoadingSkeleton from "@/components/LoadingSkeleton";
import { noteFonts, writeNoteDocument, type NoteFont } from "@/lib/noteDocument";
import { editorMetadataAction, primaryButton, secondaryButton } from "@/styles/buttons";
import { useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { TemplatePicker } from "@/components/TemplatePicker";
import { templates } from "@/lib/templates";
import { Popover, PopoverContent, PopoverTrigger } from "@heroui/react";
import { ArrowLeft, Check, Loader2, FolderOpen, Plus } from "lucide-react";
import type { Editor } from "@tiptap/react";

import { useCreateNote } from "@/hooks/mutations/useCreateNote";
import { useFolders, useCreateFolder } from "@/hooks/useFolder";
import TagSelector from "@/components/editor/TagSelector";
import EditorToolbar from "@/components/editor/EditorToolbar";
import { WritingAssistant } from "@/components/editor/Assistant";
import { usePreferences } from "@/contexts/Preferences";
import { colorOptions } from "@/constant/colorPickerOptions";
import NoteContentEditor from "@/components/editor/NoteContentEditor";
import { useAppearance } from "@/contexts/AppearanceContext";
import LeaveDraftDialog, { useDraftNavigation, useEditorDraft } from "@/components/LeaveDraftDialog";
import type { NoteDraft } from "@/lib/editorDrafts";

const pickerSurface = "w-56 max-w-[calc(100vw-2rem)] items-stretch border border-[var(--app-border)] bg-[var(--app-surface)] p-1 text-[var(--app-text)]";
const starterButton = secondaryButton + " inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 px-2 py-1 hover:bg-[var(--app-focus-soft)] @max-[24rem]:flex-col @max-[24rem]:gap-0.5 @max-[24rem]:text-xs";
const pickerOption = "flex min-h-11 w-full items-center justify-between gap-2 rounded-[var(--app-radius-control)] px-3 text-left text-sm hover:bg-[var(--app-raised)]";
const pickerInput = "min-h-11 min-w-0 flex-1 rounded-[var(--app-radius-control)] border border-[var(--app-control)] bg-[var(--app-ground)] px-2 text-sm";
const pickerAdd = primaryButton + " rounded-lg! grid size-11 shrink-0 place-items-center";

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

const CreateNotesPage: React.FC = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [initialTemplate] = useState(() => templates.find(t => t.id === params.get("template")));
  const [selecting, setSelecting] = useState(false);
  const session = useEditorDraft("note");
  const restored = session.restored?.kind === "note" ? session.restored : null;
  const { mutate: createNote, isPending } = useCreateNote(session.onCreated);
  const { data: folders = [], isLoading: loadingFolders } = useFolders();
  const { mutate: createFolder, isPending: isCreatingFolder } = useCreateFolder();
  const { showWordCount, lineNumbers, spellCheck } = useAppearance();
  const {prefs}=usePreferences();

  const [initial] = useState<NoteDraft>(() => restored ?? { kind: "note", title: initialTemplate?.title ?? "", content: initialTemplate?.html ?? "", font: prefs.font, folderId: params.get("folder"), tagIds: [] });
  const [title, setTitle] = useState(initial.title);
  const [chosenFont, setFont] = useState<NoteFont>();
  const font=chosenFont??(restored ? initial.font : prefs.font);
  const [content, setContent] = useState(initial.content);
  const [selectedFolderId, setSelectedFolderId] = useState(initial.folderId);
  const [selectedTagIds, setSelectedTagIds] = useState(initial.tagIds);
  const [error, setError] = useState<string | null>(null);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [picker, setPicker] = useState<"folder" | null>(null);
  const [newFolderName, setNewFolderName] = useState("");
  const [stats, setStats] = useState(() => parseStats(initial.content));
  const [editor, setEditor] = useState<Editor | null>(null);
  const changed = title !== initial.title || (content !== initial.content && !(editor?.isEmpty && !initial.content)) ||
    (chosenFont!==undefined && font !== initial.font) || selectedFolderId !== initial.folderId || selectedTagIds.join() !== initial.tagIds.join();
  const blocker = useDraftNavigation(session, changed);

  const handleSubmit = () => {
    if (!title.trim() || isPending) return;

    setError(null);
    createNote({
      title: title.trim(),
      content: writeNoteDocument(font, content) || undefined,
      folder_id: selectedFolderId ?? undefined,
      tag_ids: selectedTagIds.length ? selectedTagIds : undefined,
    }, {
      onError: () => setError("Could not save this note. Your draft is still here. Try again."),
    });
  };

  const addFolder = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newFolderName.trim();
    if (!name || isCreatingFolder) return;

    setPickerError(null);
    createFolder(name, {
      onSuccess: (folder) => {
        setSelectedFolderId(folder.id);
        setNewFolderName("");
        setPicker((current) => current === "folder" ? null : current);
      },
      onError: () => setPickerError("Could not create the folder. Try again."),
    });
  };

  const changePicker = (type: "folder", open: boolean) => {
    setPickerError(null);
    setPicker((current) => open ? type : current === type ? null : current);
  };

  const selectedFolder = folders.find((folder) => folder.id === selectedFolderId);

  return (
    <main className="@container mx-auto flex min-h-svh max-w-4xl flex-col px-3 pb-[calc(var(--note-nav-space,4rem)+.25rem)] pt-16 min-[375px]:px-4 sm:px-6 min-[1101px]:pb-4" onKeyDownCapture={event => {
      if (prefs.shortcuts && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key === "Enter"
        && !event.repeat && !event.nativeEvent.isComposing && !document.querySelector("dialog[open], [role=dialog][aria-modal=true]")) {
        event.preventDefault();
        event.stopPropagation();
        handleSubmit();
      }
    }}>
      <header className="mb-2 flex items-center justify-between gap-2">
        <button
          aria-label="Go back"
          className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-[var(--app-raised)]"
          type="button"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft aria-hidden="true" size={19} />
        </button>
        <h1 className="flex-1 text-[clamp(1rem,5cqi,1.125rem)] font-semibold text-[var(--app-text)]">New note</h1>
        <button
          className={primaryButton + " relative flex h-[2.0625rem] items-center gap-2 px-3 text-sm after:absolute after:inset-x-0 after:inset-y-[-.34375rem] sm:px-5"}
          disabled={isPending || !title.trim()}
          type="button"
          onClick={handleSubmit}
        >
          {isPending ? <Loader2 aria-hidden="true" className="motion-safe:animate-spin" size={15} /> : null}
          {isPending ? "Saving…" : "Save"}
        </button>
      </header>

      <div className={"flex flex-1 flex-col gap-2 [@media(max-height:600px)]:gap-1 "+(colorOptions.find(c=>c.value===prefs.background)?.surface??"")}>
        {error && (
          <p className="rounded-[var(--app-radius-control)] bg-[var(--app-danger-soft)] px-3 py-2 text-sm text-[var(--app-negative)]" role="alert">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Popover
            classNames={{ content: pickerSurface }}
            isOpen={picker === "folder"}
            placement="bottom-start"
            onOpenChange={(open) => changePicker("folder", open)}
          >
            <PopoverTrigger>
              <button className={editorMetadataAction} type="button">
                <FolderOpen aria-hidden="true" className="shrink-0" size={16} />
                <span className="truncate">{selectedFolder?.name ?? "Add to folder"}</span>
              </button>
            </PopoverTrigger>
            <PopoverContent aria-label="Choose a folder">
              <div className="max-h-48 overflow-y-auto">
                <button
                  aria-pressed={selectedFolderId === null}
                  className={pickerOption}
                  type="button"
                  onClick={() => {
                    setSelectedFolderId(null);
                    setPicker(null);
                  }}
                >
                  None
                  {selectedFolderId === null ? <Check aria-hidden="true" size={16} /> : null}
                </button>
                {loadingFolders && <LoadingSkeleton shape="rows" label="Loading available folders" />}
                {folders.map((folder) => (
                  <button
                    key={folder.id}
                    aria-pressed={selectedFolderId === folder.id}
                    className={pickerOption}
                    type="button"
                    onClick={() => {
                      setSelectedFolderId(folder.id);
                      setPicker(null);
                    }}
                  >
                    <span className="truncate">{folder.name}</span>
                    {selectedFolderId === folder.id ? <Check aria-hidden="true" size={16} /> : null}
                  </button>
                ))}
              </div>
              <form className="mt-1 flex gap-1 border-t border-[var(--app-rule)] p-1" onSubmit={addFolder}>
                <input
                  aria-label="New folder name"
                  className={pickerInput}
                  maxLength={100}
                  placeholder="New folder name"
                  value={newFolderName}
                  onChange={(event) => setNewFolderName(event.target.value)}
                />
                <button
                  aria-label="Create folder"
                  className={pickerAdd}
                  disabled={!newFolderName.trim() || isCreatingFolder}
                  type="submit"
                >
                  {isCreatingFolder ? <Loader2 aria-hidden="true" className="motion-safe:animate-spin" size={15} /> : <Plus aria-hidden="true" size={17} />}
                </button>
              </form>
              {pickerError && <p className="px-2 pb-2 text-sm text-[var(--app-negative)]" role="alert">{pickerError}</p>}
            </PopoverContent>
          </Popover>

          <TagSelector selected={selectedTagIds} onChange={setSelectedTagIds} />
        </div>

        <WritingAssistant editor={editor} />
        {prefs.templates && editor && editor.isEmpty && (
          <div className="grid grid-cols-3 gap-1.5 text-sm text-[var(--app-muted)] @[30rem]:flex @[30rem]:flex-wrap @[30rem]:items-center">
            <span className="sr-only @[30rem]:not-sr-only">Start with</span>
            <button type="button" className={starterButton} onClick={() => setSelecting(true)}><SpiralNotebook size={18}/><span><span className="@max-[24rem]:sr-only">Select </span>template</span></button>
            <button type="button" className={starterButton} onClick={() => editor.chain().focus().toggleTaskList().run()}><SpiralNotebook size={18} />Checklist</button>
            <button type="button" className={starterButton} onClick={() => editor.chain().focus().insertContent([{ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: new Date().toLocaleDateString(undefined, { dateStyle: "long" }) }] }, { type: "paragraph" }]).run()}><OpenBook size={18} /><span>Journal<span className="@max-[24rem]:sr-only"> entry</span></span></button>
          </div>
        )}
        <EditorToolbar editor={editor} font={font} onFontChange={setFont} />
        {selecting && <TemplatePicker onClose={() => setSelecting(false)} onChoose={t => {
          if (!title.trim()) setTitle(t.title);
          editor?.commands.setContent(t.html, { emitUpdate: true });
          setSelecting(false);
        }}/>}
        <div className={"relative flex flex-1 flex-col [&>div]:flex [&>div]:flex-1 [&_.tiptap]:flex-1 " + noteFonts[font].className}>
          {editor?.isEmpty && !title && <OpenBook aria-hidden="true" className="pointer-events-none absolute right-1 bottom-0 size-9 opacity-75 sm:size-20" rotate={-8} />}
          <textarea
            data-note-title
            spellCheck={spellCheck}
            aria-label="Note title"
            className="field-sizing-content w-full resize-none rounded-[var(--app-radius-control)] bg-transparent text-[clamp(1.4rem,7cqi,2.25rem)] font-semibold leading-tight tracking-[-0.025em] text-[var(--app-text)] caret-[var(--app-focus)] focus-visible:outline-none! placeholder:text-[var(--app-muted)]"
            maxLength={255}
            placeholder="Untitled note"
            rows={1}
            value={title}
            onChange={(event) => {
              setError(null);
              setTitle(event.target.value);
            }}
          />

          <NoteContentEditor
            defaultContent={initial.content}
            onEditorReady={setEditor}
            onChange={(html) => {
              setContent(html);
              if (showWordCount || lineNumbers) setStats(parseStats(html));
            }}
          />
        </div>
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
      {blocker.state === "blocked" && <LeaveDraftDialog kind="note" pending={isPending} blocker={blocker} discard={session.clear}
        save={() => session.store({ kind: "note", title, content, font, folderId: selectedFolderId, tagIds: selectedTagIds })} />}
    </main>
  );
};

export default CreateNotesPage;

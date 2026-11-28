import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Popover, PopoverContent, PopoverTrigger } from "@heroui/react";
import { ArrowLeft, Check, Loader2, FolderOpen, Tag, X, Plus } from "lucide-react";
import type { Editor } from "@tiptap/react";

import { useCreateNote } from "@/hooks/mutations/useCreateNote";
import { useFolders, useCreateFolder } from "@/hooks/useFolder";
import { useTags, useCreateTag } from "@/hooks/useTags";
import EditorToolbar from "@/components/editor/EditorToolbar";
import NoteContentEditor from "@/components/editor/NoteContentEditor";
import { useAppearance } from "@/contexts/AppearanceContext";

const pickerSurface = "w-56 max-w-[calc(100vw-2rem)] items-stretch border border-[var(--app-border)] bg-[var(--app-surface)] p-1 text-[var(--app-text)]";
const pickerTrigger = "secondary-button flex min-h-11 max-w-full items-center gap-2 px-3 py-1.5 text-sm";
const pickerOption = "flex min-h-11 w-full items-center justify-between gap-2 rounded-[var(--app-radius-control)] px-3 text-left text-sm hover:bg-[var(--app-raised)]";
const pickerInput = "min-h-11 min-w-0 flex-1 rounded-[var(--app-radius-control)] border border-[var(--app-control)] bg-[var(--app-ground)] px-2 text-sm";
const pickerAdd = "primary-button primary-button-compact grid size-11 shrink-0 place-items-center";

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

const CreateNotesPage: React.FC = () => {
  const navigate = useNavigate();
  const { mutate: createNote, isPending } = useCreateNote();
  const { data: folders = [] } = useFolders();
  const { data: tags = [] } = useTags();
  const { mutate: createFolder, isPending: isCreatingFolder } = useCreateFolder();
  const { mutate: createTag, isPending: isCreatingTag } = useCreateTag();
  const { showWordCount, lineNumbers } = useAppearance();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [picker, setPicker] = useState<"folder" | "tag" | null>(null);
  const [newFolderName, setNewFolderName] = useState("");
  const [newTagName, setNewTagName] = useState("");
  const [stats, setStats] = useState({ words: 0, chars: 0, lines: 1 });
  const [editor, setEditor] = useState<Editor | null>(null);

  const toggleTag = (tagId: number) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId)
        ? prev.filter((id) => id !== tagId)
        : [...prev, tagId],
    );
  };

  const handleSubmit = () => {
    if (!title.trim() || isPending) return;

    setError(null);
    createNote({
      title: title.trim(),
      content: content || undefined,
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

  const addTag = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newTagName.trim();
    if (!name || isCreatingTag) return;

    setPickerError(null);
    createTag(name, {
      onSuccess: (tag) => {
        setSelectedTagIds((previous) => previous.includes(tag.id) ? previous : [...previous, tag.id]);
        setNewTagName("");
      },
      onError: () => setPickerError("Could not create the tag. Try again."),
    });
  };

  function changePicker(type: "folder" | "tag", open: boolean) {
    setPickerError(null);
    setPicker((current) => open ? type : current === type ? null : current);
  }

  const selectedFolder = folders.find((folder) => folder.id === selectedFolderId);
  const selectedTags = tags.filter((tag) => selectedTagIds.includes(tag.id));

  return (
    <main className="mx-auto min-h-screen max-w-4xl px-4 pb-36 pt-20 sm:px-6 min-[1101px]:pb-24">
      <header className="mb-6 flex items-center justify-between gap-3">
        <button
          aria-label="Go back"
          className="secondary-button grid size-11 shrink-0 place-items-center"
          type="button"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft aria-hidden="true" size={19} />
        </button>
        <h1 className="flex-1 text-lg font-semibold text-[var(--app-text)]">New note</h1>
        <button
          className="primary-button flex min-h-11 items-center gap-2 px-5 text-sm"
          disabled={isPending || !title.trim()}
          type="button"
          onClick={handleSubmit}
        >
          {isPending ? <Loader2 aria-hidden="true" className="animate-spin" size={15} /> : null}
          {isPending ? "Saving?" : "Save"}
        </button>
      </header>

      <div className="space-y-4">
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
              <button className={pickerTrigger} type="button">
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
                  {isCreatingFolder ? <Loader2 aria-hidden="true" className="animate-spin" size={15} /> : <Plus aria-hidden="true" size={17} />}
                </button>
              </form>
              {pickerError && <p className="px-2 pb-2 text-sm text-[var(--app-negative)]" role="alert">{pickerError}</p>}
            </PopoverContent>
          </Popover>

          <Popover
            classNames={{ content: pickerSurface }}
            isOpen={picker === "tag"}
            placement="bottom-start"
            onOpenChange={(open) => changePicker("tag", open)}
          >
            <PopoverTrigger>
              <button className={pickerTrigger} type="button">
                <Tag aria-hidden="true" size={16} />
                Add tag
              </button>
            </PopoverTrigger>
            <PopoverContent aria-label="Choose tags">
              <div className="max-h-48 overflow-y-auto">
                {tags.length === 0 && (
                  <p className="px-3 py-2 text-sm text-[var(--app-muted)]">No tags yet</p>
                )}
                {tags.map((tag) => (
                  <button
                    key={tag.id}
                    aria-pressed={selectedTagIds.includes(tag.id)}
                    className={pickerOption}
                    type="button"
                    onClick={() => toggleTag(tag.id)}
                  >
                    <span className="truncate">{tag.name}</span>
                    {selectedTagIds.includes(tag.id) ? <Check aria-hidden="true" size={16} /> : null}
                  </button>
                ))}
              </div>
              <form className="mt-1 flex gap-1 border-t border-[var(--app-rule)] p-1" onSubmit={addTag}>
                <input
                  aria-label="New tag name"
                  className={pickerInput}
                  maxLength={50}
                  placeholder="New tag name"
                  value={newTagName}
                  onChange={(event) => setNewTagName(event.target.value)}
                />
                <button
                  aria-label="Create tag"
                  className={pickerAdd}
                  disabled={!newTagName.trim() || isCreatingTag}
                  type="submit"
                >
                  {isCreatingTag ? <Loader2 aria-hidden="true" className="animate-spin" size={15} /> : <Plus aria-hidden="true" size={17} />}
                </button>
              </form>
              {pickerError && <p className="px-2 pb-2 text-sm text-[var(--app-negative)]" role="alert">{pickerError}</p>}
            </PopoverContent>
          </Popover>

          {selectedTags.map((tag) => (
            <span
              key={tag.id}
              className="flex max-w-full items-center gap-1 rounded-[var(--app-radius-control)] bg-[var(--app-raised)] pl-2.5 text-xs text-[var(--app-text)]"
            >
              <span className="truncate">{tag.name}</span>
              <button
                aria-label={"Remove tag " + tag.name}
                className="grid size-9 shrink-0 place-items-center"
                type="button"
                onClick={() => toggleTag(tag.id)}
              >
                <X aria-hidden="true" size={13} />
              </button>
            </span>
          ))}
        </div>

        <textarea
          aria-label="Note title"
          className="w-full resize-none rounded-[var(--app-radius-control)] bg-transparent text-3xl font-semibold leading-tight tracking-[-0.025em] text-[var(--app-text)] placeholder:text-[var(--app-muted)] sm:text-4xl"
          maxLength={255}
          placeholder="Untitled note"
          rows={2}
          value={title}
          onChange={(event) => {
            setError(null);
            setTitle(event.target.value);
          }}
        />

        <NoteContentEditor
          onEditorReady={setEditor}
          onChange={(html) => {
            setContent(html);
            if (showWordCount || lineNumbers) setStats(parseStats(html));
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
};

export default CreateNotesPage;

import { useEffect } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";

import { sanitizeNoteHtml } from "@/lib/sanitizeHtml";
import { useAppearance } from "@/contexts/AppearanceContext";
import { usePreferences } from "@/contexts/Preferences";
import { createSpellingPlugin, spellingKey } from "@/lib/editorSpelling";

const NoteTaskItem = TaskItem.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      "data-task-due": { default: null, keepOnSplit: false },
      "data-task-id": { default: null, keepOnSplit: false },
    };
  },
});

const editorClasses = [
  "space-y-4",
  "caret-[var(--app-focus)] focus:outline-none! focus-visible:outline-none!",
  "[&_h2]:mt-8 [&_h2]:text-2xl [&_h2]:font-semibold",
  "[&_h3]:mt-6 [&_h3]:text-lg [&_h3]:font-semibold",
  "[&_ul]:list-disc",
  "[&_ol]:list-decimal [&_ol]:pl-6",
  "[&_ul]:pl-6",
  "[&_blockquote]:border-l-2 [&_blockquote]:border-[var(--app-control)] [&_blockquote]:pl-4 [&_blockquote]:text-[var(--app-muted)]",
  "[&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-ink [&_pre]:p-4 [&_pre]:font-mono [&_pre]:text-sm [&_pre]:text-paper",
  "[&_img]:max-w-full [&_img]:rounded-xl",
  "[&_a]:text-[var(--app-focus)] [&_a]:underline",
  "[&_.is-editor-empty:first-child]:before:pointer-events-none [&_.is-editor-empty:first-child]:before:float-left [&_.is-editor-empty:first-child]:before:h-0 [&_.is-editor-empty:first-child]:before:text-[var(--app-faint)] [&_.is-editor-empty:first-child]:before:content-[attr(data-placeholder)]",
  "min-h-12 w-full break-words pb-3 text-[length:var(--editor-font-size,1rem)] leading-8 text-[var(--app-text)]",
].join(" ");

interface Props {
  defaultContent?: string;
  onChange: (html: string) => void;
  onEditorReady: (editor: Editor | null) => void;
}

/**
 * Structured rich-text editing replaces the browser's deprecated execCommand API.
 * Tiptap owns the document model; only sanitised HTML crosses the app/API boundary.
 */
const NoteContentEditor: React.FC<Props> = ({
  defaultContent = "",
  onChange,
  onEditorReady,
}) => {
  const { spellCheck } = useAppearance();
  const {prefs}=usePreferences();
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, link: false }),
      Placeholder.configure({ placeholder: "Start writing…" }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
        protocols: ["http", "https", "mailto"],
      }),
      Image.configure({ allowBase64: true }),
      TaskList,
      NoteTaskItem.configure({ nested: true }),
    ],
    content: sanitizeNoteHtml(defaultContent),
    editorProps: {
      attributes: {
        "aria-label": "Note content",
        spellcheck: String(spellCheck),
        "aria-multiline": "true",
        role: "textbox",
        "data-note-editor": "true",
        class: editorClasses,
      },
    },
    onUpdate: ({ editor: activeEditor }) => {
      onChange(sanitizeNoteHtml(activeEditor.getHTML()));
    },
  });

  useEffect(() => {
    if (!editor || !spellCheck || !navigator.language.toLowerCase().startsWith("en")) return;
    editor.registerPlugin(createSpellingPlugin());
    return () => { if (!editor.isDestroyed) editor.unregisterPlugin(spellingKey); };
  }, [editor, spellCheck]);

  useEffect(() => {
    onEditorReady(editor);
    return () => onEditorReady(null);
  }, [editor, onEditorReady]);

  useEffect(() => {
    if (!editor) return;
    const nextContent = sanitizeNoteHtml(defaultContent);
    if (nextContent !== editor.getHTML()) {
      editor.commands.setContent(nextContent, { emitUpdate: false });
    }
  }, [defaultContent, editor]);

  return <EditorContent editor={editor} className={prefs.spacing==="compact"?"[&_.tiptap]:leading-6!":prefs.spacing==="relaxed"?"[&_.tiptap]:leading-10!":""} />;
};

export default NoteContentEditor;

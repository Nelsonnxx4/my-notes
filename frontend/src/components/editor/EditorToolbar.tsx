import { noteFonts, type NoteFont } from "@/lib/noteDocument";
import type { Editor } from "@tiptap/react";
import { useState } from "react";

import {
  Bold,
  ChevronDown,
  CheckSquare,
  ImagePlus,
  Italic,
  Link,
  List,
  ListOrdered,
  Quote,
} from "lucide-react";

import Tooltip from "@/components/Tooltip";

interface EditorToolbarProps {
  editor: Editor | null;
  font: NoteFont;
  onFontChange: (font: NoteFont) => void;
}

interface Tool {
  label: string;
  icon: React.ElementType;
  active: (editor: Editor) => boolean;
  execute: (editor: Editor) => void;
}

const tools: Tool[] = [
  {
    label: "Bold",
    icon: Bold,
    active: (editor) => editor.isActive("bold"),
    execute: (editor) => editor.chain().focus().toggleBold().run(),
  },
  {
    label: "Italic",
    icon: Italic,
    active: (editor) => editor.isActive("italic"),
    execute: (editor) => editor.chain().focus().toggleItalic().run(),
  },
  {
    label: "Bullet list",
    icon: List,
    active: (editor) => editor.isActive("bulletList"),
    execute: (editor) => editor.chain().focus().toggleBulletList().run(),
  },
  {
    label: "Numbered list",
    icon: ListOrdered,
    active: (editor) => editor.isActive("orderedList"),
    execute: (editor) => editor.chain().focus().toggleOrderedList().run(),
  },
  {
    label: "Checklist",
    icon: CheckSquare,
    active: (editor) => editor.isActive("taskList"),
    execute: (editor) => editor.chain().focus().toggleTaskList().run(),
  },
  {
    label: "Quote",
    icon: Quote,
    active: (editor) => editor.isActive("blockquote"),
    execute: (editor) => editor.chain().focus().toggleBlockquote().run(),
  },
];

const EditorToolbar: React.FC<EditorToolbarProps> = ({ editor, font, onFontChange }) => {
  const [expanded, setExpanded] = useState(false);
  if (!editor) return null;

  const setLink = () => {
    const previousUrl = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Paste a secure link", previousUrl ?? "https://");

    if (url === null) return;
    if (!/^https?:\/\//i.test(url) && !/^mailto:/i.test(url)) return;
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  };

  const insertImage = () => {
    const url = window.prompt("Paste an image URL (https only)", "https://");

    if (!url || !/^https:\/\//i.test(url)) return;
    const alt = window.prompt("Describe the image for readers who cannot see it. Leave blank for a decorative image.", "");
    if (alt !== null) editor.chain().focus().setImage({ src: url, alt }).run();
  };

  return (
    <div
      data-note-toolbar
      aria-label="Formatting controls"
      className="sticky bottom-[calc(var(--note-nav-space,4rem)+env(safe-area-inset-bottom))] z-30 order-last flex max-w-full flex-wrap items-center gap-0.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] px-1 py-px sm:top-[calc(3.5rem+env(safe-area-inset-top))] sm:bottom-auto sm:order-none sm:mb-2"
      role="toolbar"
    >
      <button type="button" aria-expanded={expanded} onMouseDown={event => event.preventDefault()} className="inline-flex items-center gap-1.5 min-h-11 flex-1 rounded-lg px-3 text-left text-sm font-semibold text-[var(--app-focus)] sm:hidden" onClick={() => {
        setExpanded(!expanded);
      }}>Format <ChevronDown className="disclosure-chevron" size={15} aria-hidden="true" /></button>
      <button type="button" className="note-editing-done min-h-11 px-3 text-sm font-semibold text-[var(--app-focus)]"
        onMouseDown={event => event.preventDefault()}
        onClick={(event) => {
          setExpanded(false);
          const container = event.currentTarget.closest("dialog") ?? document.getElementById("workspace-content");
          container?.focus({ preventScroll: true });
        }}>Done</button>
      <select aria-label="Note font" value={font} onChange={event => onFontChange(event.target.value as NoteFont)} className="note-font-select h-9 shrink-0 text-sm pointer-coarse:h-11 pointer-coarse:text-base">
        {Object.entries(noteFonts).map(([key, option]) => <option key={key} value={key} className={option.className}>{option.label}</option>)}
      </select>
      <div className={`sm:contents ${expanded ? "flex w-full flex-wrap items-center gap-1" : "hidden"}`}>
      {tools.map(({ label, icon: Icon, active, execute }) => {
        const isActive = active(editor);

        return (
          <Tooltip key={label} label={label}>
            <button
              aria-label={label}
              aria-pressed={isActive}
              className={`grid size-9 shrink-0 place-items-center rounded-[var(--app-radius-control)] transition-colors pointer-coarse:size-11 ${
                isActive
                  ? "bg-[var(--app-active)] text-[var(--app-text)]"
                  : "text-[var(--app-muted)] hover:bg-[var(--app-raised)] hover:text-[var(--app-text)]"
              }`}
              type="button"
              onClick={() => execute(editor)}
              onMouseDown={(event) => event.preventDefault()}
            >
              <Icon size={16} strokeWidth={1.7} />
            </button>
          </Tooltip>
        );
      })}
      <span
        aria-hidden="true"
        className="mx-1 h-5 w-px bg-[var(--app-border)]"
      />
      <Tooltip label="Add link">
        <button
          aria-label="Add link"
          className="grid size-9 shrink-0 place-items-center rounded-[var(--app-radius-control)] text-[var(--app-muted)] transition-colors hover:bg-[var(--app-raised)] hover:text-[var(--app-text)] pointer-coarse:size-11"
          type="button"
          onClick={setLink}
          onMouseDown={(event) => event.preventDefault()}
        >
          <Link size={16} strokeWidth={1.7} />
        </button>
      </Tooltip>
      <Tooltip label="Insert image">
        <button
          aria-label="Insert image from URL"
          className="grid size-9 shrink-0 place-items-center rounded-[var(--app-radius-control)] text-[var(--app-muted)] transition-colors hover:bg-[var(--app-raised)] hover:text-[var(--app-text)] pointer-coarse:size-11"
          type="button"
          onClick={insertImage}
          onMouseDown={(event) => event.preventDefault()}
        >
          <ImagePlus size={16} strokeWidth={1.7} />
        </button>
      </Tooltip>
      </div>
    </div>
  );
};

export default EditorToolbar;

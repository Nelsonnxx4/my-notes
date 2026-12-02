import WorkspaceDialog from "./WorkspaceDialog";
import { platformModifier, workspaceShortcuts } from "@/lib/shortcuts";
import { X } from "lucide-react";

const groups = [
  { title: "Workspace", items: Object.values(workspaceShortcuts) },
  {
    title: "Command palette",
    items: [
      { label: "Move through results", keys: ["↑ / ↓"] },
      { label: "Open the selected result", keys: ["Enter"] },
      { label: "Close a dialog", keys: ["Esc"] },
    ],
  },
  {
    title: "Writing a note",
    items: [
      { label: "Bold", keys: [platformModifier, "B"] },
      { label: "Italic", keys: [platformModifier, "I"] },
      { label: "Undo", keys: [platformModifier, "Z"] },
      { label: "Save a new note", keys: [platformModifier, "Enter"] },
    ],
  },
];

const ShortcutHelp = ({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) => {
  return (
    <WorkspaceDialog
      isOpen={isOpen}
      title="Keyboard shortcuts"
      onClose={onClose}
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xl font-semibold">Keyboard shortcuts</p>
          <button
            type="button"
            aria-label="Close help"
            onClick={onClose}
            className="grid size-11 place-items-center rounded-lg hover:bg-[var(--app-raised)]"
          >
            <X size={18} />
          </button>
        </div>
        {groups.map((group) => (
          <section key={group.title} className="mt-4">
            <h3 className="mb-1 text-sm font-semibold">{group.title}</h3>
            <dl className="divide-y divide-[var(--app-rule)]">
              {group.items.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-3 py-2 text-sm"
                >
                  <dt>{item.label}</dt>
                  <dd className="flex shrink-0 gap-1">
                    {item.keys.map((key) => (
                      <kbd
                        key={key}
                        className="rounded border border-[var(--app-control)] bg-[var(--app-raised)] px-1.5 py-0.5 text-xs"
                      >
                        {key}
                      </kbd>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </WorkspaceDialog>
  );
};

export default ShortcutHelp;

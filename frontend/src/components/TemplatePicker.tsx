import { useState } from "react";
import ForwardArrow from "@/components/ForwardArrow";
import { X } from "lucide-react";
import WorkspaceDialog from "./WorkspaceDialog";
import {
  categories,
  templates,
  type Category,
  type NoteTemplate,
} from "@/lib/templates";
import { primaryButton } from "@/styles/buttons";

export const CategoryFilter = ({
  value,
  onChange,
}: {
  value: Category;
  onChange: (value: Category) => void;
}) => {
  return (
    <div aria-label="Template categories" className="flex flex-wrap gap-1.5">
      {categories.map((c) => (
        <button
          key={c}
          type="button"
          aria-pressed={c === value}
          onClick={() => onChange(c)}
          className={
            "min-h-10 rounded-full px-4 text-sm font-medium " +
            (c === value
              ? "bg-[var(--app-text)] text-[var(--app-ground)]"
              : "bg-[var(--app-raised)] hover:bg-[var(--app-active)]")
          }
        >
          {c}
        </button>
      ))}
    </div>
  );
};

export const TemplatePicker = ({
  initial,
  onChoose,
  onClose,
}: {
  initial?: NoteTemplate;
  onChoose: (t: NoteTemplate) => void;
  onClose: () => void;
}) => {
  const [category, setCategory] = useState<Category>("All");
  const [selected, setSelected] = useState<NoteTemplate>(
    initial ?? templates[0],
  );
  const visible = templates.filter(
    (t) => category === "All" || t.category === category,
  );
  return (
    <WorkspaceDialog
      title="Select template"
      isOpen
      onClose={onClose}
      className="w-[min(46rem,calc(100%-1rem))]!"
    >
      <div className="space-y-4 p-5 sm:p-7">
        <div className="flex items-center justify-between">
          <p className="text-xl font-semibold">Select template</p>
          <button
            aria-label="Close templates"
            onClick={onClose}
            className="grid size-10 place-items-center"
          >
            <X size={18} />
          </button>
        </div>
        <CategoryFilter
          value={category}
          onChange={(c) => {
            setCategory(c);
            if (c !== "All" && selected.category !== c)
              setSelected(templates.find((t) => t.category === c)!);
          }}
        />
        <div className="grid max-h-[42dvh] gap-2 overflow-y-auto p-1 sm:grid-cols-2">
          {visible.map((t) => (
            <button
              key={t.id}
              aria-pressed={selected.id === t.id}
              onClick={() => setSelected(t)}
              className={
                "flex min-h-14 items-center gap-3 rounded-xl border px-3 text-left text-sm font-semibold " +
                (selected.id === t.id
                  ? "border-[var(--app-focus)] bg-[var(--app-focus-soft)]"
                  : "border-[var(--app-border)] hover:bg-[var(--app-raised)] focus-visible:bg-[var(--app-raised)]")
              }
            >
              <t.sticker size={32} />
              {t.title}
            </button>
          ))}
        </div>
        <div className="border-t border-[var(--app-rule)] pt-4">
          <p className="text-sm text-[var(--app-muted)]">
            {selected.description}
          </p>
          <button
            className={
              primaryButton +
              " mt-4 inline-flex min-h-11 items-center gap-3 px-4 text-sm"
            }
            onClick={() => onChoose(selected)}
          >
            Use template <ForwardArrow />
          </button>
        </div>
      </div>
    </WorkspaceDialog>
  );
};

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { CategoryFilter, TemplatePicker } from "@/components/TemplatePicker";
import { templates, type Category, type NoteTemplate } from "@/lib/templates";

const TemplatesPage = () => {
  const navigate = useNavigate();
  const [category, setCategory] = useState<Category>("All");
  const [picked, setPicked] = useState<NoteTemplate | null>(null);
  return (
    <main className="mobile-workspace-page mx-auto max-w-7xl px-4 pt-20 pb-28 md:px-8 xl:px-10">
      <h1 className="mb-2 mobile-page-title text-4xl font-medium tracking-tight">Templates</h1>
      <p className="mb-6 text-sm text-[var(--app-muted)]">
        Start a note with a plan, a prompt or a place to collect ideas.
      </p>
      <CategoryFilter value={category} onChange={setCategory} />
      <div className="mt-4 grid gap-2.5 md:gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {templates
          .filter((t) => category === "All" || t.category === category)
          .map((t) => (
            <article
              key={t.id}
              className="flex flex-col overflow-hidden rounded-xl lg:rounded-2xl lg:border lg:border-[var(--app-border)] bg-[var(--app-surface)]"
            >
              <div
                className={
                  "relative grid h-[clamp(4rem,21vw,8rem)] place-items-center overflow-hidden " +
                  t.paper
                }
              >
                <div
                  aria-hidden="true"
                  className="absolute top-6 h-36 w-36 rotate-[-8deg] rounded-t-md bg-white/80 shadow-md"
                />
                <t.sticker size={78} className="relative size-[clamp(3rem,13vw,4.875rem)]" />
              </div>
              <div className="flex flex-1 flex-col items-start p-3 min-[420px]:p-4 lg:p-5">
                <p className="text-xs text-[var(--app-muted)]">{t.category}</p>
                <h2 className="my-1 text-xl font-semibold tracking-tight">
                  {t.title}
                </h2>
                <p className="mb-3 flex-1 text-sm text-[var(--app-muted)]">
                  {t.description}
                </p>
                <button
                  className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[var(--app-focus)] hover:underline"
                  onClick={() => setPicked(t)}
                >
                  Select template <ArrowUpRight size={16} />
                </button>
              </div>
            </article>
          ))}
      </div>
      {picked && (
        <TemplatePicker
          initial={picked}
          onClose={() => setPicked(null)}
          onChoose={(t) => navigate("/create?template=" + t.id)}
        />
      )}
    </main>
  );
};

export default TemplatesPage;

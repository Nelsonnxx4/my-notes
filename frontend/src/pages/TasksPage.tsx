import EmptyStateArt from "@/components/EmptyStateArt";
import { ReminderButton } from "@/components/Reminders";
import LoadingSkeleton from "@/components/LoadingSkeleton";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  ListTodo,
  Plus,
  Trash2,
} from "lucide-react";
import { SpiralNotebook } from "trazo-stickers";
import { createNote, updateNote } from "@/api/notes.api";
import { useNotes } from "@/hooks/queries/useNotes";
import { broadcastNotesChanged } from "@/lib/noteEvents";
import { editTasks, listTasks, type TaskEdit } from "@/lib/noteTasks";
import { primaryButton } from "@/styles/buttons";
import type { Note } from "@/types";

const localDay = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
};

const TasksPage = () => {
  const { data: notes = [], isLoading, isError } = useNotes();
  const cache = useQueryClient();
  const [chosen, setChosen] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [schedule, setSchedule] = useState<{
    noteId: string;
    index: number;
  } | null>(null);
  const groups = useMemo(
    () => notes.map((note) => ({ note, tasks: listTasks(note.content) })),
    [notes],
  );
  const lists = groups.filter((group) => group.tasks.length);
  const active = groups.find(
    (group) => group.note.id === (chosen ?? lists[0]?.note.id),
  );
  const tasks = active?.tasks ?? [];
  const done = tasks.filter((task) => task.checked).length;

  const change = useMutation({
    mutationFn: ({ note, edit }: { note?: Note; edit: TaskEdit }) => {
      const content = editTasks(note?.content ?? null, edit);
      return note
        ? updateNote(note.id, { content, expected_updated_at: note.updatedAt })
        : createNote({ title: "Things to do", content });
    },
    onSuccess: async (note, { edit }) => {
      if ("add" in edit) setDraft("");
      setSchedule(null);
      setChosen(note.id);
      cache.setQueryData(["note", note.id], note);
      broadcastNotesChanged();
      void cache.invalidateQueries({queryKey:["reminders"]});
      await cache.invalidateQueries({ queryKey: ["notes"] });
    },
    onError: () => {
      void cache.invalidateQueries({ queryKey: ["notes"] });
    },
  });

  if (isLoading) return <main className="mobile-workspace-page mx-auto max-w-7xl px-4 pt-20 md:px-7"><h1 className="mb-5 mobile-page-title text-4xl font-medium tracking-tight">Tasks</h1><LoadingSkeleton shape="rows" label="Loading task lists" /></main>;

  return (
    <main className="mobile-workspace-page mx-auto max-w-7xl px-4 pt-20 pb-28 md:px-7">
      <h1 className="mb-5 mobile-page-title text-4xl font-medium tracking-tight">Tasks</h1>
      <div className="grid overflow-hidden rounded-xl lg:rounded-2xl lg:border lg:border-[var(--app-border)] bg-[var(--app-surface)] lg:grid-cols-[15rem_1fr]">
        <aside className="space-y-2 bg-[var(--app-raised)] p-4">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <ListTodo size={17} />
            Task lists
          </h2>
          {lists.map(({ note, tasks: items }) => (
            <button
              key={note.id}
              disabled={change.isPending}
              onClick={() => setChosen(note.id)}
              aria-pressed={active?.note.id === note.id}
              className={
                "flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-sm " +
                (active?.note.id === note.id
                  ? "bg-[var(--app-surface)] font-semibold shadow-sm"
                  : "hover:bg-[var(--app-active)]")
              }
            >
              <span className="truncate">{note.title}</span>
              <span className="text-xs">
                {items.filter((t) => t.checked).length}/{items.length}
              </span>
            </button>
          ))}
          {!lists.length && (
            <p className="text-sm text-[var(--app-muted)]">
              Your note checklists appear here.
            </p>
          )}
        </aside>
        <section className="min-w-0 p-3.5 min-[420px]:p-5 lg:min-h-96 lg:p-8">
          <div className="flex items-start justify-between gap-3">
            {lists.length || isError ? <SpiralNotebook size={42} /> : <EmptyStateArt scene="tasks" compact />}
            {active && (
              <Link
                className="inline-flex items-center gap-1 text-sm text-[var(--app-focus)]"
                to={"/notes/" + active.note.id}
              >
                Open note <ArrowUpRight size={15} />
              </Link>
            )}
          </div>
          <h2 className="mt-3 wrap-anywhere text-[clamp(1.125rem,4.8vw,1.875rem)] font-medium tracking-tight">
            {active?.note.title ?? "Things to do"}
          </h2>
          <p className="mt-1 mb-5 text-sm text-[var(--app-muted)]">
            {tasks.length
              ? done + " of " + tasks.length + " complete"
              : "Add the first task to this list."}
          </p>
          {isError && <p role="alert">Could not load your notes.</p>}
          <ul>
            {tasks.map((t) => (
              <li
                key={t.index}
                className="flex flex-wrap items-center gap-x-2 border-b border-[var(--app-rule)] py-1"
              >
                <button
                  role="checkbox"
                  aria-checked={t.checked}
                  aria-label={t.text}
                  disabled={change.isPending}
                  onClick={() =>
                    change.mutate({
                      note: active?.note,
                      edit: { index: t.index, checked: !t.checked },
                    })
                  }
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <span
                    className={
                      "grid size-5 shrink-0 place-items-center rounded-full border " +
                      (t.checked
                        ? "border-primary bg-primary text-ink"
                        : "border-[var(--app-muted)]")
                    }
                  >
                    <Check aria-hidden="true" size={14} className={"motion-safe:transition-[opacity,scale] motion-safe:duration-150 " + (t.checked ? "opacity-100" : "scale-75 opacity-0")} />
                  </span>
                  <span
                    className={
                      t.checked
                        ? "wrap-anywhere text-[var(--app-muted)] line-through"
                        : "wrap-anywhere"
                    }
                  >
                    {t.text}
                  </span>
                </button>
                {!t.checked && active && <ReminderButton noteId={active.note.id} label={t.text} task={async () => {
                  if (t.id) return t.id;
                  const taskId = crypto.randomUUID();
                  await change.mutateAsync({note:active.note,edit:{index:t.index,taskId}});
                  return taskId;
                }} />}
                <button
                  aria-label={"Schedule " + t.text}
                  aria-expanded={
                    schedule?.noteId === active?.note.id &&
                    schedule?.index === t.index
                  }
                  className="flex min-h-10 items-center gap-1 rounded-md px-1.5 text-xs text-[var(--app-muted)] hover:bg-[var(--app-raised)]"
                  onClick={() =>
                    setSchedule(
                      schedule?.noteId === active?.note.id &&
                        schedule?.index === t.index
                        ? null
                        : { noteId: active!.note.id, index: t.index },
                    )
                  }
                >
                  <CalendarDays size={15} />
                  {t.due && <time dateTime={t.due}>{t.due}</time>}
                </button>
                <button
                  aria-label={"Delete task " + t.text}
                  disabled={change.isPending}
                  onClick={() =>
                    change.mutate({
                      note: active?.note,
                      edit: { remove: t.index },
                    })
                  }
                  className="grid size-10 place-items-center text-[var(--app-muted)] hover:text-[var(--app-negative)]"
                >
                  <Trash2 size={15} />
                </button>
                {schedule?.noteId === active?.note.id &&
                  schedule?.index === t.index && (
                    <fieldset
                      disabled={change.isPending}
                      className="mb-2 flex w-full flex-wrap items-center gap-2 rounded-lg bg-[var(--app-raised)] p-2 text-xs"
                    >
                      <legend className="sr-only">Due date</legend>
                      {["Today", "Tomorrow"].map((label, index) => (
                        <button
                          key={label}
                          className="min-h-9 rounded-full bg-[var(--app-surface)] px-3"
                          onClick={() =>
                            change.mutate({
                              note: active?.note,
                              edit: { index: t.index, due: localDay(index) },
                            })
                          }
                        >
                          {label}
                        </button>
                      ))}
                      <input
                        aria-label="Due date"
                        type="date"
                        value={t.due}
                        className="min-h-9 rounded-md bg-[var(--app-surface)] px-2"
                        onChange={(e) =>
                          change.mutate({
                            note: active?.note,
                            edit: { index: t.index, due: e.target.value },
                          })
                        }
                      />
                      {t.due && (
                        <button
                          className="min-h-9 px-2"
                          onClick={() =>
                            change.mutate({
                              note: active?.note,
                              edit: { index: t.index, due: "" },
                            })
                          }
                        >
                          Clear date
                        </button>
                      )}
                    </fieldset>
                  )}
              </li>
            ))}
          </ul>
          <form
            className="mt-5 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (draft.trim() && !change.isPending)
                change.mutate({
                  note: active?.note,
                  edit: { add: draft.trim() },
                });
            }}
          >
            <label className="flex flex-wrap items-center gap-2 text-xs text-[var(--app-muted)]">
              Add to note
              <select
                disabled={change.isPending}
                value={active?.note.id ?? ""}
                onChange={(e) => setChosen(e.target.value)}
                className="max-w-full rounded-md bg-[var(--app-raised)] p-2 text-sm text-[var(--app-text)]"
              >
                <option value="">New task note</option>
                {notes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex gap-2">
              <input
                aria-label="Task name"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                disabled={change.isPending}
                placeholder="Add a task…"
                className="min-w-0 flex-1 rounded-lg border border-[var(--app-control)] px-3"
              />
              <button
                disabled={
                  change.isPending || !draft.trim() || isLoading || isError
                }
                className={
                  primaryButton +
                  " inline-flex min-h-11 items-center gap-1 px-3 text-sm"
                }
              >
                <Plus size={15} />
                Add task
              </button>
            </div>
          </form>
          {change.isError && (
            <p role="alert" className="mt-3 text-sm text-[var(--app-negative)]">
              Could not save this change. Check the latest list and try again.
            </p>
          )}
        </section>
      </div>
    </main>
  );
};

export default TasksPage;

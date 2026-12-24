import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Bell, Trash2 } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import api from "@/api/axios";
import { usePreferences } from "@/contexts/Preferences";
import { useReminders, type Reminder } from "@/components/Reminders";
import { secondaryButton } from "@/styles/buttons";

export default function RemindersPage() {
  const list = useReminders();
  const {alerts,toggleAlerts:toggle,alertNotice:notice}=usePreferences();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);
  const change = useMutation({
    mutationFn: async ({
      item,
      action,
    }: {
      item: Reminder;
      action: string;
    }) => {
      const url = "/reminders/" + item.id;
      if (action === "remove") await api.delete(url);
      else await api.patch(url, { action, dueAt: item.dueAt });
    },
    onSettled: async () => {
      await list.refetch();
      setNow(Date.now());
    },
  });
  const items = [...(list.data?.items ?? [])].sort(
    (a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt),
  );
  return (
    <main className="mobile-workspace-page mx-auto max-w-4xl px-4 pt-20 pb-28 md:px-7">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="mobile-page-title text-4xl font-medium tracking-tight">
          Reminders
        </h1>
        <button
          className={
            secondaryButton + " flex min-h-11 items-center gap-2 px-3 text-sm"
          }
          aria-pressed={alerts}
          onClick={toggle}
        >
          <Bell size={16} />
          {alerts ? "Disable" : "Enable"} browser alerts
        </button>
      </div>
      <p className="text-sm text-[var(--app-muted)]">
        {notice ||
          "Browser alerts work while Not-lify is open. Snoozing shifts future repeats too."}
      </p>
      {list.isPending ? (
        <p>Loading reminders…</p>
      ) : list.isError ? (
        <p role="alert">
          Could not load reminders.{" "}
          <button className="underline" onClick={() => list.refetch()}>
            Retry
          </button>
        </p>
      ) : !items.length ? (
        <section className="my-8 rounded-2xl border border-[var(--app-border)] p-8 text-center">
          <Bell className="mx-auto mb-3" size={28} />
          <h2 className="font-semibold">No reminders yet</h2>
          <p className="mt-2">
            Choose Remind me in a{" "}
            <Link className="underline" to="/notes">
              saved note
            </Link>{" "}
            or the bell beside a{" "}
            <Link className="underline" to="/tasks">
              task
            </Link>
            .
          </p>
        </section>
      ) : null}
      {change.isError && (
        <p role="alert">
          Could not change this reminder. Check the list and try again.
        </p>
      )}
      {[true, false].map((late) => {
        const group = items.filter(
          (item) => Date.parse(item.dueAt) <= now === late,
        );
        return group.length ? (
          <section key={String(late)} className="mt-7">
            <h2 className="mb-2 font-semibold">
              {late ? "Overdue" : "Upcoming"} · {group.length}
            </h2>
            {group.map((item) => (
              <article
                key={item.id}
                className="flex flex-wrap items-center gap-3 border-b border-[var(--app-rule)] py-4 text-sm"
              >
                <div className="min-w-40 flex-1 break-words">
                  <Link
                    className="text-base font-semibold hover:underline"
                    to={"/notes/" + item.noteId}
                  >
                    {item.label}
                  </Link>
                  <p className="text-[var(--app-muted)]">
                    {item.taskId ? "Task in " : ""}
                    {item.note.title}
                  </p>
                  <time
                    className={late ? "text-[var(--app-negative)]" : ""}
                    dateTime={item.dueAt}
                  >
                    {new Date(item.dueAt).toLocaleString()} · {item.cadence}
                    {item.email ? " · Email" : ""}
                  </time>
                </div>
                {late && (
                  <>
                    <button
                      className={secondaryButton + " min-h-10 px-3"}
                      disabled={change.isPending}
                      onClick={() => change.mutate({ item, action: "snooze" })}
                    >
                      Snooze 10 min
                    </button>
                    <button
                      className="min-h-10 underline"
                      disabled={change.isPending}
                      onClick={() => change.mutate({ item, action: "done" })}
                    >
                      Done
                    </button>
                  </>
                )}
                <button
                  aria-label={"Remove reminder " + item.label}
                  disabled={change.isPending}
                  className="grid size-10 place-items-center"
                  onClick={() => change.mutate({ item, action: "remove" })}
                >
                  <Trash2 size={16} />
                </button>
              </article>
            ))}
          </section>
        ) : null;
      })}
    </main>
  );
}

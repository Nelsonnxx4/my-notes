import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { usePreferences } from "@/contexts/Preferences";
import api from "@/api/axios";
import { errorMessage } from "@/api/workspace.api";
import WorkspaceDialog from "./WorkspaceDialog";
import {
  editorMetadataAction,
  primaryButton,
  secondaryButton,
} from "@/styles/buttons";

export interface Reminder {
  id: string;
  noteId: string;
  label: string;
  dueAt: string;
  cadence: string;
  email: boolean;
  taskId: string | null;
  note: { title: string };
}
export function useReminders(poll = false) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["reminders", user?.id],
    enabled: !!user,
    queryFn: async () =>
      (await api.get<{ items: Reminder[]; emailReady: boolean }>("/reminders"))
        .data,
    refetchInterval: poll ? 60000 : false,
    refetchIntervalInBackground: true,
    retry: false,
    staleTime: 15000,
  });
}

export function ReminderAlerts() {
  const {prefs,alerts}=usePreferences();
  const { user, token } = useAuth();
  const { data } = useReminders(true);
  const [count, setCount] = useState(0);
  useEffect(() => {
    setCount(0);
    if (!data || !user) return;
    function check() {
      if (localStorage.getItem("token") !== token) return;
      const due = data!.items.filter(
        (item) => Date.parse(item.dueAt) <= Date.now(),
      );
      setCount(due.length);
      if (
        !("Notification" in window) ||
        Notification.permission !== "granted" ||
        !alerts || localStorage.getItem("alerts:" + user!.id) !== "on"
      )
        return;
      for (const item of due) {
        const key = "reminder:" + user!.id + ":" + item.id;
        if (localStorage.getItem(key) === item.dueAt) continue;
        try {
          const alert = new Notification("Not-lify reminder", {
            body: prefs.hideContent ? "A reminder is due." : item.label,
            tag: key,
          });
          alert.onclick = () => {
            window.focus();
            window.location.assign("/reminders");
          };
          localStorage.setItem(key, item.dueAt);
        } catch {
          break;
        }
      }
    }
    check();
    const timer = setInterval(check, 10000);
    return () => clearInterval(timer);
  }, [data, user, token,alerts,prefs.hideContent]);
  return prefs.banners && count && location.pathname !== "/reminders" ? (
    <Link
      role="status"
      to="/reminders"
      className="fixed right-4 bottom-24 z-30 flex items-center gap-2 rounded-full bg-emerald-800 px-4 py-3 text-sm text-white shadow-lg md:bottom-6"
    >
      <Bell size={16} />
      {count} reminder{count === 1 ? "" : "s"} due
    </Link>
  ) : null;
}

const field =
  "block min-h-11 w-full rounded-xl border border-[var(--app-control)] bg-[var(--app-surface)] px-3 mt-1";
export function ReminderButton({
  noteId,
  label,
  task,
}: {
  noteId: string;
  label: string;
  task?: () => Promise<string>;
}) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={task ? "Remind me about " + label : undefined}
        title="Set reminder"
        className={
          task
            ? "grid size-10 place-items-center text-[var(--app-muted)]"
            : editorMetadataAction
        }
        onClick={() => {
          setSaved(false);
          setOpen(true);
        }}
      >
        <Bell size={16} />
        {!task && "Remind me"}
      </button>
      {saved && (
        <Link role="status" to="/reminders" className="text-xs underline">
          Reminder saved
        </Link>
      )}
      {open && (
        <ReminderForm
          noteId={noteId}
          label={label}
          task={task}
          close={(ok) => {
            setOpen(false);
            setSaved(ok);
          }}
        />
      )}
    </>
  );
}

function ReminderForm({
  noteId,
  label,
  task,
  close,
}: {
  noteId: string;
  label: string;
  task?: () => Promise<string>;
  close: (ok: boolean) => void;
}) {
  const cache = useQueryClient();
  const { data } = useReminders();
  const [text, setText] = useState(label.slice(0, 180));
  const [when, setWhen] = useState(() => {
    const d = new Date(Date.now() + 3600000);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  });
  const [cadence, setCadence] = useState("once");
  const [email, setEmail] = useState(false);
  const {prefs}=usePreferences();
  const save = useMutation({
    mutationFn: async () => {
      const taskId = await task?.();
      await api.post("/reminders", {
        noteId,
        label: text.trim(),
        taskId,
        dueAt: new Date(when).toISOString(),
        cadence,
          email: email && prefs.emailReminders,
      });
    },
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: ["reminders"] });
      close(true);
    },
  });
  const valid = Date.parse(when) > Date.now();
  return (
    <WorkspaceDialog
      title="Set reminder"
      isOpen
      onClose={() => {
        if (!save.isPending) close(false);
      }}
    >
      <form
        className="space-y-4 p-6 text-sm"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) save.mutate();
        }}
      >
        <h2 className="text-xl font-semibold">Set reminder</h2>
        <label className="block">
          Reminder text
          <input
            className={field}
            value={text}
            required
            maxLength={180}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <label className="block">
          Local date and time
          <input
            className={field}
            type="datetime-local"
            required
            value={when}
            onChange={(e) => setWhen(e.target.value)}
          />
        </label>
        {!valid && <p role="alert">Choose a time in the future.</p>}
        <label className="block">
          Repeat
          <select
            className={field}
            value={cadence}
            onChange={(e) => setCadence(e.target.value)}
          >
            <option value="once">Once</option>
            <option value="daily">Every 24 hours</option>
            <option value="weekly">Every 7 days</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            disabled={!data?.emailReady || !prefs.emailReminders}
            checked={email && prefs.emailReminders}
            onChange={(e) => setEmail(e.target.checked)}
          />
          Email me {data && !data.emailReady ? "(unavailable)" : !prefs.emailReminders ? "(enable in Settings → Notifications)" : ""}
        </label>
        <p className="text-[var(--app-muted)]">
          Alerts appear while Not-lify is open. Manage browser notifications in
          Reminders.
        </p>
        {save.isError && (
          <p role="alert">
            {errorMessage(
              save.error,
              "Could not save. Check your connection and try again.",
            )}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            className={secondaryButton + " min-h-11 px-4"}
            disabled={save.isPending}
            onClick={() => close(false)}
          >
            Cancel
          </button>
          <button
            className={primaryButton + " min-h-11 px-4"}
            disabled={!text.trim() || !valid || save.isPending}
          >
            {save.isPending ? "Saving…" : "Save reminder"}
          </button>
        </div>
      </form>
    </WorkspaceDialog>
  );
}

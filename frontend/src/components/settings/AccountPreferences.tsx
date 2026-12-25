import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { clearSession } from "@/lib/authSession";
import { usePreferences, type Preferences } from "@/contexts/Preferences";
import { noteFonts, noteFontIds } from "@/lib/noteDocument";
import api from "@/api/axios";
import Toggle from "./ui/Toggle";
import SettingField from "./ui/SettingsField";
import ColorPicker from "@/components/editor/ColorPicker";

type Flag = {
  [K in keyof Preferences]: Preferences[K] extends boolean ? K : never;
}[keyof Preferences];
const select =
  "mt-2 block min-h-11 w-full max-w-xs rounded-lg border border-[var(--app-control)] bg-[var(--app-surface)] px-3";
const field = "block border-b border-[var(--app-rule)] py-4 text-sm";
export function AccountPreferences({ section }: { section: string }) {
  const {
    prefs,
    update,
    pending,
    failed,
    reload,
    alerts,
    toggleAlerts,
    alertNotice,
  } = usePreferences();
  const flag = (key: Flag, label: string, description?: string) => (
    <SettingField label={label} description={description}>
      <Toggle
        enabled={prefs[key]}
        label={label}
        onChange={(value) => update({ [key]: value })}
      />
    </SettingField>
  );
  return (
    <>
      {section === "notifications" && (
        <>
          <SettingField
            label="Browser alerts"
            description="On this device while Not-lify is open."
          >
            <Toggle
              enabled={alerts}
              label="Browser alerts"
              onChange={toggleAlerts}
            />
          </SettingField>
          {alertNotice && (
            <p role="status" className="text-sm">
              {alertNotice}
            </p>
          )}
        </>
      )}
      {failed && (
        <p role="alert" className="py-3 text-sm text-[var(--app-negative)]">
          Could not sync preferences.{" "}
          <button className="underline" onClick={reload}>
            Reload settings
          </button>
        </p>
      )}
      <fieldset
        className="min-w-0 disabled:opacity-70"
        disabled={pending || failed}
        aria-busy={pending}
      >
        {section === "notifications" && (
          <>
            {flag(
              "emailReminders",
              "Email reminders",
              "Allow email for reminders marked Email me. Switch off to pause all reminder emails.",
            )}
            {flag(
              "invitationEmails",
              "Invitation emails",
              "Keep receiving shared notes without email when turned off. Sign-in codes are unaffected.",
            )}
            {flag(
              "banners",
              "In-app reminder banners",
              "Show a due count while you work.",
            )}
            {flag(
              "hideContent",
              "Hide reminder content",
              "Use a generic message in browser alerts and reminder emails.",
            )}
          </>
        )}
        {section === "editor" && (
          <>
            <label className={field}>
              Default font for new notes
              <select
                className={select}
                value={prefs.font}
                onChange={(e) =>
                  update({ font: e.target.value as Preferences["font"] })
                }
              >
                {noteFontIds.map((id) => (
                  <option key={id} value={id}>
                    {noteFonts[id].label}
                  </option>
                ))}
              </select>
            </label>
            <div className={field}>
              <p className="mb-2">Default page colour</p>
              <ColorPicker
                value={prefs.background}
                onChange={(background) => update({ background })}
              />
            </div>
            <label className={field}>
              Line spacing
              <select
                className={select}
                value={prefs.spacing}
                onChange={(e) => update({ spacing: e.target.value })}
              >
                <option value="compact">Compact</option>
                <option value="normal">Normal</option>
                <option value="relaxed">Relaxed</option>
              </select>
            </label>
            {flag(
              "templates",
              "Template suggestions",
              "Show starter options in empty notes.",
            )}
            {flag(
              "confirmDelete",
              "Confirm note deletion",
              "Ask before moving a note to Trash.",
            )}
            {flag(
              "shortcuts",
              "Keyboard shortcuts",
              "Enable workspace shortcuts and Ctrl or Cmd + Enter to save. Standard editing keys stay available.",
            )}
          </>
        )}
        {section === "ai" && (
          <>
            {flag(
              "writing",
              "Writing assistant",
              "Get help with writing, summaries and translations. Leave out sensitive information.",
            )}
            {flag(
              "showAssistant",
              "Show assistant in editor",
              "Show the writing button when the assistant is enabled.",
            )}
            {flag(
              "recording",
              "Voice recording",
              "Allow microphone recording. Existing audio and file uploads remain available.",
            )}
            {flag(
              "transcription",
              "AI transcription",
              "Turn saved voice memos into text. Only recordings you choose are sent for transcription. Avoid sensitive recordings.",
            )}
          </>
        )}
        {section === "privacy" && (
          <>
            {flag(
              "incoming",
              "Allow incoming invitations",
              "Block new invitations without removing notes already shared with you.",
            )}
            <label className={field}>
              Default sharing permission
              <select
                className={select}
                value={prefs.defaultEdit ? "edit" : "view"}
                onChange={(e) =>
                  update({ defaultEdit: e.target.value === "edit" })
                }
              >
                <option value="view">Can view</option>
                <option value="edit">Can edit</option>
              </select>
            </label>
            <label className={field}>
              Voice memos in new shares
              <select
                className={select}
                value={prefs.shareAudio}
                onChange={(e) => update({ shareAudio: e.target.value })}
              >
                <option value="ask">Ask each time</option>
                <option value="never">Never include</option>
                <option value="always">Always include</option>
              </select>
              <span className="mt-2 block text-xs text-[var(--app-muted)]">
                Manage existing permissions in Share note.
              </span>
            </label>
          </>
        )}
      </fieldset>
    </>
  );
}

type Session = {
  id: string;
  current: boolean;
  device: string;
  started: number;
};
export function DeviceSessions() {
  const { token } = useAuth();
  const [confirm, setConfirm] = useState(false);
  const list = useQuery({
    queryKey: ["sessions"],
    queryFn: async () =>
      (await api.get<Session[]>("/preferences/sessions")).data,
    retry: false,
    staleTime: 0,
  });
  const end = useMutation({
    mutationFn: async (id: string) =>
      api.delete("/preferences/sessions" + (id ? "/" + id : "")),
    onSuccess: (_, id) => {
      if (!id && token) clearSession(token);
      else void list.refetch();
    },
  });
  return (
    <section className="mt-6 space-y-3 text-sm">
      <h3 className="font-semibold">Signed-in devices</h3>
      <p className="text-xs text-[var(--app-muted)]">
        Older sessions appear when they next connect. Signing out everywhere
        also ends those sessions.
      </p>
      {list.isLoading && <p>Loading devices…</p>}
      {list.isError && (
        <button className="underline" onClick={() => list.refetch()}>
          Retry loading devices
        </button>
      )}
      {list.data?.map((item) => (
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-rule)] pb-2"
          key={item.id}
        >
          <div>
            {item.device}
            <p className="text-xs text-[var(--app-muted)]">
              {new Date(item.started).toLocaleString()}
            </p>
          </div>
          {item.current ? (
            <span className="text-xs font-semibold">This session</span>
          ) : (
            <button
              className="min-h-11 underline"
              disabled={end.isPending}
              onClick={() => end.mutate(item.id)}
            >
              Sign out
            </button>
          )}
        </div>
      ))}
      {end.isError && <p role="alert">Could not sign out. Try again.</p>}
      {confirm && (
        <p>
          End every session, including this one? Save any unsynced changes
          first.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {confirm && (
          <button disabled={end.isPending} onClick={() => setConfirm(false)}>
            Cancel
          </button>
        )}
        <button
          className="min-h-11 rounded-lg border border-[var(--app-negative)] px-3 text-[var(--app-negative)]"
          disabled={end.isPending}
          onClick={() => (confirm ? end.mutate("") : setConfirm(true))}
        >
          {confirm ? "Confirm sign out" : "Sign out of all devices"}
        </button>
      </div>
    </section>
  );
}

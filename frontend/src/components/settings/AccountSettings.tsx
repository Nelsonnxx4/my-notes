import { LogOut } from "lucide-react";
import { useState, type FormEvent } from "react";
import { saveDisplayName } from "@/api/auth.api";
import { useNavigate } from "react-router-dom";

import { useAuth } from "@/contexts/AuthContext";
import AccountAvatar from "@/components/AccountAvatar";
import { accountDisplayName } from "@/lib/authSession";

const AccountSettings = () => {
  const { user, token, setCredentials, logout } = useAuth();
  const navigate = useNavigate();

  const name = accountDisplayName(user);
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const value = draft ?? name;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!token || !value.trim() || saving) return;
    setSaving(true);
    setFeedback("");
    try {
      const updated = await saveDisplayName(value.trim());
      if (localStorage.getItem("token") !== token || updated.id !== user?.id) return;
      setCredentials({ user: updated, token });
      setDraft(null);
      setFeedback("Display name saved.");
    } catch {
      setFeedback("Couldn’t save your display name. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = () => {
    void logout();
    navigate("/auth/login", { replace: true });
  };

  return (
    <div className="w-full space-y-6">
      <div className="flex items-center gap-3">
          <AccountAvatar userId={user?.id} large />
          <div className="min-w-0">
            <h3 className="break-words font-semibold">{name}</h3>
            <p className="text-sm break-all text-[var(--app-muted)]">{user?.email}</p>
          </div>
      </div>

      <hr className="border-[var(--app-rule)]" />

      <form onSubmit={save} className="max-w-md space-y-2">
        <label htmlFor="account-name" className="text-sm font-semibold">Display name</label>
        <div className="flex flex-wrap gap-2">
          <input id="account-name" autoComplete="nickname" required maxLength={100}
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-[var(--app-control)] px-3"
            value={value} disabled={saving}
            onChange={event => { setDraft(event.target.value); setFeedback(""); }} />
          <button type="submit" disabled={saving || !value.trim() || value.trim() === (user?.name ?? name)}
            className="min-h-11 rounded-lg bg-[var(--app-focus-soft)] px-4 font-semibold text-[var(--app-focus)] disabled:opacity-50">
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
        <p role="status" className="text-sm text-[var(--app-muted)]">{feedback}</p>
      </form>

      <button
        type="button"
        className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium hover:bg-[var(--app-raised)]"
        onClick={handleSignOut}
      >
        <LogOut size={15} strokeWidth={1.5} />
        Sign out
      </button>
    </div>
  );
};

export default AccountSettings;

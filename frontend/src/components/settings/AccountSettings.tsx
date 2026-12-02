import { primaryButton } from "@/styles/buttons";
import { useState } from "react";
import { Check, LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "@/contexts/AuthContext";
import { displayNameKey } from "@/lib/authSession";

const AccountSettings = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const nameKey = user ? displayNameKey(user.id) : null;
  const emailPrefix = user?.email?.split("@")[0] ?? "User";

  const [name, setName] = useState<string>(
    () => (nameKey ? localStorage.getItem(nameKey) : null) ?? emailPrefix,
  );
  const [saved, setSaved] = useState(false);

  function save() {
    const trimmed = name.trim() || emailPrefix;
    if (nameKey) localStorage.setItem(nameKey, trimmed);
    setName(trimmed);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function handleSignOut() {
    void logout();
    navigate("/auth/login", { replace: true });
  }

  return (
    <div className="w-full space-y-6">
      <div>
        <div className="mb-6 flex items-center gap-3 border-b border-[var(--app-rule)] pb-5">
          <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-[var(--app-focus-soft)] text-lg font-semibold text-[var(--app-focus)]">{(name.trim() || emailPrefix).charAt(0).toUpperCase()}</span>
          <div className="min-w-0">
            <h3 className="truncate font-semibold">{name.trim() || emailPrefix}</h3>
            <p className="text-sm break-all text-[var(--app-muted)]">{user?.email}</p>
          </div>
        </div>

        <form className="max-w-md space-y-3" onSubmit={event => { event.preventDefault(); save(); }}>
          <label htmlFor="settings-display-name" className="block text-sm font-semibold">Display name</label>
          <input
            className="min-h-11 w-full rounded-lg border border-[var(--app-control)] bg-[var(--app-raised)] px-3 text-base focus-visible:outline-[var(--app-focus)] md:text-sm"
            id="settings-display-name"
            placeholder="Display name"
            type="text"
            value={name}
            onChange={(e) => { setSaved(false); setName(e.target.value); }}
          />

          <button className={primaryButton + " flex min-h-11 items-center gap-2 px-4 text-sm"} type="submit">
            {saved && <Check size={14} strokeWidth={2.5} />}
            {saved ? "Saved" : "Save changes"}
          </button>
        </form>
      </div>

      <hr className="border-[var(--app-rule)]" />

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

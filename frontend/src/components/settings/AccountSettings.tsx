import { useState } from "react";
import { Check, LogOut } from "lucide-react";
import { Input } from "@heroui/react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "@/contexts/AuthContext";
import { displayNameKey } from "@/lib/authSession";

const inputClasses = {
  inputWrapper:
    "outline-none px-3 py-2 rounded-lg border border-[var(--app-control)] bg-[var(--app-raised)] focus-within:ring-1 focus-within:ring-[var(--app-focus)] transition",
  input: "text-sm outline-none",
};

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
        <h3 className="text-base font-semibold text-[var(--app-text)] mb-4">Profile</h3>

        <div className="flex items-center gap-4 mb-6">
          <div className="relative">
            <div className="h-16 w-16 rounded-full bg-[var(--app-focus-soft)] ring-2 ring-[var(--app-control)] flex items-center justify-center text-[var(--app-text)] text-xl font-bold select-none">
              {name.charAt(0).toUpperCase()}
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full bg-[var(--app-positive)] border-2 border-[var(--app-surface)]" />
          </div>
        </div>

        <div className="space-y-3">
          <Input
            classNames={inputClasses}
            aria-label="Display name"
            placeholder="Display name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            classNames={inputClasses}
            description="Your sign-in email — cannot be changed here."
            isReadOnly
            aria-label="Email"
            placeholder="Email"
            type="email"
            value={user?.email ?? ""}
          />
        </div>

        <button
          className={`mt-4 flex items-center gap-2 px-4 py-2 text-sm cursor-pointer w-full sm:w-auto ${
            saved
              ? "rounded-xl bg-[var(--app-raised)] text-[var(--app-positive)] border border-[var(--app-control)]"
              : "primary-button"
          }`}
          onClick={save}
        >
          {saved && <Check size={14} strokeWidth={2.5} />}
          {saved ? "Saved" : "Save changes"}
        </button>
      </div>

      <hr className="border-[var(--app-rule)]" />

      <div>
        <h3 className="text-base font-semibold text-[var(--app-text)] mb-3">Account</h3>
        <div className="space-y-1">
          <button
            className="flex items-center gap-2 w-full px-3 py-2.5 rounded-lg text-sm text-[var(--app-negative)] hover:bg-[var(--app-danger-soft)] transition cursor-pointer"
            onClick={handleSignOut}
          >
            <LogOut size={15} strokeWidth={1.5} />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
};

export default AccountSettings;

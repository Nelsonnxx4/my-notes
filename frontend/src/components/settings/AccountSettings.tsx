import { LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "@/contexts/AuthContext";
import { accountDisplayName } from "@/lib/authSession";

const AccountSettings = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const name = accountDisplayName(user);

  const handleSignOut = () => {
    void logout();
    navigate("/auth/login", { replace: true });
  };

  return (
    <div className="w-full space-y-6">
      <div className="flex items-center gap-3">
          <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-[var(--app-focus-soft)] text-lg font-semibold text-[var(--app-focus)]">{name.charAt(0).toUpperCase()}</span>
          <div className="min-w-0">
            <h3 className="break-words font-semibold">{name}</h3>
            <p className="text-sm break-all text-[var(--app-muted)]">{user?.email}</p>
          </div>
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

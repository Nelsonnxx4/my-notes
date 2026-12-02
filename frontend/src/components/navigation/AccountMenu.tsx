import { useEffect, useId, useRef, useState } from "react";
import { ChevronUp, CircleHelp, LogOut, Settings } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { displayNameKey } from "@/lib/authSession";
import { OPEN_SHORTCUT_HELP } from "@/lib/appEvents";

export default function AccountMenu({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const group = useRef<HTMLDivElement>(null);
  const panelId = useId();
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!group.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const name =
    (user && localStorage.getItem(displayNameKey(user.id))) ||
    user?.email.split("@")[0] ||
    "Account";
  const avatar = (
    <span
      aria-hidden="true"
      className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--app-focus-soft)] font-semibold text-[var(--app-focus)]"
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
  const action =
    "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm hover:bg-[var(--app-raised)]";
  return (
    <div
      ref={group}
      className="relative"
      onBlur={(event) => {
        if (
          event.relatedTarget &&
          !event.currentTarget.contains(event.relatedTarget)
        )
          setOpen(false);
      }}
    >
      <span
        aria-hidden="true"
        className={
          "pointer-events-none absolute top-1/2 -translate-y-1/2 " +
          (compact ? "left-1.5" : "left-2")
        }
      >
        {avatar}
      </span>
      <button
        data-account-trigger
        ref={trigger}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
        aria-label={name + ", Account menu"}
        type="button"
        className={
          compact
            ? "grid size-11 place-items-center"
            : "flex min-h-12 w-full items-center gap-3 rounded-lg py-2 pl-[3.25rem] pr-2 text-sm hover:bg-[var(--app-active)]"
        }
      >
        {!compact && (
          <>
            <span className="min-w-0 flex-1 truncate text-left font-medium">
              {name}
            </span>
            <ChevronUp size={15} />
          </>
        )}
      </button>
      {open && (
        <div
          id={panelId}
          data-account-panel
          role="region"
          aria-label="Account"
          className={
            "absolute z-50 max-h-[65dvh] overflow-y-auto w-52 items-stretch rounded-xl border border-[var(--app-control)] bg-[var(--app-surface)] p-2 text-[var(--app-text)] shadow-xl " +
            (compact ? "right-0 top-full" : "bottom-full left-0 mb-1")
          }
        >
          <div className="mb-1 flex items-center gap-3 border-b border-[var(--app-rule)] px-3 py-3">
            {avatar}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{name}</p>
              <p className="truncate text-xs text-[var(--app-muted)]">
                {user?.email}
              </p>
            </div>
          </div>
          <Link
            to="/settings"
            state={{ section: "account" }}
            className={action}
            onClick={() => setOpen(false)}
          >
            <Settings size={16} />
            Settings
          </Link>
          <button
            type="button"
            className={action}
            onClick={() => {
              setOpen(false);
              window.dispatchEvent(
                new CustomEvent(OPEN_SHORTCUT_HELP, {
                  detail: trigger.current,
                }),
              );
            }}
          >
            <CircleHelp size={16} />
            Help
          </button>
          <button
            type="button"
            className={action}
            onClick={() => {
              setOpen(false);
              void logout();
            }}
          >
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

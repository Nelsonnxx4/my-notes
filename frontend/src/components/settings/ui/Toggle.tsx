const Toggle: React.FC<{
  enabled: boolean;
  label: string;
  onChange: (v: boolean) => void;
}> = ({ enabled, label, onChange }) => (
  <button
    aria-checked={enabled}
    aria-label={label}
    role="switch"
    type="button"
    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200
      ${enabled ? "bg-[var(--app-positive)]" : "bg-[var(--app-control)]"}`}
    onClick={() => onChange(!enabled)}
  >
    <span
      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow motion-safe:transition-transform motion-safe:duration-150
        ${enabled ? "translate-x-5" : "translate-x-0.5"}`}
    />
  </button>
);

export default Toggle;

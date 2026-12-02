interface Props {
  value: string;
  onChange: (val: string) => void;
}

export default function NoteTitleInput({ value, onChange }: Props) {
  return (
    <textarea
      aria-label="Note title"
      maxLength={255}
      className="text-[clamp(2rem,4vw,3.25rem)] leading-tight font-medium tracking-tight mb-6 w-full resize-none bg-transparent text-[var(--app-text)] caret-[var(--app-focus)] focus-visible:outline-none! placeholder:text-[var(--app-muted)]"
      placeholder="Untitled Note"
      rows={2}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

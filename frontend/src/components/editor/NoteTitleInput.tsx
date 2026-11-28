interface Props {
  value: string;
  onChange: (val: string) => void;
}

export default function NoteTitleInput({ value, onChange }: Props) {
  return (
    <textarea
      aria-label="Note title"
      maxLength={255}
      className="mb-6 w-full resize-none bg-transparent text-4xl font-bold leading-tight text-[var(--app-text)] placeholder:text-[var(--app-muted)]"
      placeholder="Untitled Note"
      rows={2}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

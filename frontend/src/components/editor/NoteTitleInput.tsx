import { useAppearance } from "@/contexts/AppearanceContext";

interface Props {
  value: string;
  onChange: (val: string) => void;
}

const NoteTitleInput = ({ value, onChange }: Props) => {
  const { spellCheck } = useAppearance();
  return (
    <textarea
      data-note-title
      spellCheck={spellCheck}
      aria-label="Note title"
      maxLength={255}
      className="text-[clamp(2rem,4vw,3.25rem)] leading-tight font-medium tracking-tight mb-2 field-sizing-content w-full resize-none bg-transparent text-[var(--app-text)] caret-[var(--app-focus)] focus-visible:outline-none! placeholder:text-[var(--app-muted)]"
      placeholder="Untitled Note"
      rows={1}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
};

export default NoteTitleInput;

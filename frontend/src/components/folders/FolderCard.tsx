import { BookStack } from "trazo-stickers";

export interface FolderColorScheme {
  bg: string;
  text: string;
  border: string;
  icon: string;
}

export const FOLDER_COLORS = [
  {
    bg: "bg-[#fc843e18]",
    text: "text-[#c45a1a]",
    border: "border-[#fc843e50]",
    icon: "text-[#fc843e]",
  },
  {
    bg: "bg-[#D7B0CB18]",
    text: "text-[#9b5c88]",
    border: "border-[#D7B0CB50]",
    icon: "text-[#c47fb0]",
  },
  {
    bg: "bg-[#926bf418]",
    text: "text-[#6b3fcf]",
    border: "border-[#926bf450]",
    icon: "text-[#926bf4]",
  },
  {
    bg: "bg-[#D1F5E0]",
    text: "text-[#2e8b57]",
    border: "border-[#D1F5E050]",
    icon: "text-[#5fcf8a]",
  },
  {
    bg: "bg-[#FFE4D6]",
    text: "text-[#c4601a]",
    border: "border-[#FFE4D650]",
    icon: "text-[#f0944d]",
  },
  {
    bg: "bg-[#f6ec3318]",
    text: "text-[#a08a00]",
    border: "border-[#f6ec3350]",
    icon: "text-[#d4c220]",
  },
  {
    bg: "bg-[#E03F4018]",
    text: "text-[#b52b2b]",
    border: "border-[#E03F4050]",
    icon: "text-[#e05c5c]",
  },
  {
    bg: "bg-[#bfdbfe]",
    text: "text-[#1e40af]",
    border: "border-[#93c5fd50]",
    icon: "text-[#3b82f6]",
  },
];

interface FolderCardProps {
  title: string;
  count: number;
  colorScheme: FolderColorScheme;
}

const FolderCard: React.FC<FolderCardProps> = ({
  title,
  count,
  colorScheme,
}) => {
  return (
    <div
      className="group flex min-h-24 min-[420px]:min-h-28 lg:min-h-32 min-w-0 flex-col justify-between gap-3 rounded-[var(--app-radius-card)] bg-[var(--app-surface)] p-3 lg:border lg:border-[var(--app-border)] lg:p-4 md:min-w-48"
      data-folder-tone={colorScheme.bg}
    >
      <BookStack size={40} rotate={-5} />

      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-semibold leading-tight wrap-anywhere text-[var(--app-text)]">
          {title}
        </span>
        <span className="text-xs text-[var(--app-faint)]">
          {count} {count === 1 ? "note" : "notes"}
        </span>
      </div>
    </div>
  );
};

export default FolderCard;

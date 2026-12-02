import { BookStack } from "trazo-stickers";
import { Link } from "react-router-dom";
import { primaryButton, secondaryButton } from "@/styles/buttons";
import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FolderPlusIcon, Loader2, Check, X } from "lucide-react";

import FolderCard from "@/components/folders/FolderCard";
import { useNoteFilters } from "@/contexts/NoteFiltersContext";
import { useFolders, useCreateFolder } from "@/hooks/useFolder";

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

function hashIndex(str: string, len: number): number {
  let hash = 0;

  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);

    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }

  return Math.abs(hash) % len;
}

const FolderPage: React.FC = () => {
  const { clearFilters } = useNoteFilters();
  const { data: folders = [], isLoading } = useFolders();
  const { mutate: createFolder, isPending: isCreating } = useCreateFolder();

  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isAdding) inputRef.current?.focus();
  }, [isAdding]);

  const handleCreate = () => {
    const name = newName.trim();

    if (!name) return;
    createFolder(name, {
      onSuccess: () => {
        setNewName("");
        setIsAdding(false);
      },
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleCreate();
    if (e.key === "Escape") {
      setIsAdding(false);
      setNewName("");
    }
  };

  return (
    <main className="min-h-screen px-4 md:px-6 xl:px-10 pt-20 pb-28 md:pt-20">
      <h1 className="mb-6 text-[clamp(1.6rem,3vw,2.15rem)] leading-tight font-medium tracking-tight text-[var(--app-text)]">Folders</h1>
      {isLoading ? (
        <div className="flex items-center justify-center h-40">
          <Loader2 className="animate-spin text-[var(--app-muted)]" size={24} />
        </div>
      ) : (
        <section className={folders.length ? "flex flex-wrap items-start gap-3" : "grid min-h-[50svh] place-items-center"}>
          <AnimatePresence>
            {folders.map((folder, i) => {
              const colorScheme =
                FOLDER_COLORS[hashIndex(folder.id, FOLDER_COLORS.length)];

              return (
                <motion.div
                  key={folder.id}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  initial={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.3, delay: i * 0.04 }}
                >
                  <Link to={"/notes?folder=" + encodeURIComponent(folder.id)} onClick={clearFilters} className="block rounded-xl"><FolderCard
                    colorScheme={colorScheme}
                    count={folder.noteCount}
                    title={folder.name}
                  /></Link>
                </motion.div>
              );
            })}
          </AnimatePresence>

          <motion.div
            animate={{ opacity: 1, scale: 1 }}
            initial={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.3, delay: folders.length * 0.04 }}
          >
            {isAdding || !folders.length ? (
              <div className="mx-auto flex w-full max-w-sm flex-col gap-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5">
                <BookStack size={48} />
                {!folders.length && <h2 className="text-lg font-semibold">Create your first folder</h2>}
                <div className="flex flex-col gap-2">
                  <input
                    ref={inputRef}
                    className="w-full rounded-md border border-[var(--app-control)] px-2 py-1 text-sm outline-none focus:border-gray-400"
                    disabled={isCreating}
                    maxLength={100}
                    aria-label="Folder name"
                    placeholder="Folder name"
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    onKeyDown={handleKeyDown}
                  />
                  <div className="flex gap-1.5">
                    <button
                      className={primaryButton + " rounded-lg! flex items-center gap-1 px-3 py-1 text-xs"}
                      disabled={!newName.trim() || isCreating}
                      type="button"
                      onClick={handleCreate}
                    >
                      {isCreating ? (
                        <Loader2 className="animate-spin" size={11} />
                      ) : (
                        <Check size={11} />
                      )}
                      Create
                    </button>
                    {folders.length > 0 && <button
                      aria-label="Cancel folder creation"
                      className={secondaryButton + " rounded-lg! px-2 py-1 text-xs"}
                      type="button"
                      onClick={() => {
                        setIsAdding(false);
                        setNewName("");
                      }}
                    >
                      <X size={11} />
                    </button>}
                  </div>
                </div>
              </div>
            ) : (
              <button
                aria-label="New folder"
                className="flex min-h-35 min-w-35 cursor-pointer flex-col items-center justify-center rounded-[var(--app-radius-card)] border border-dashed border-[var(--app-control)] bg-[var(--app-raised)] p-4 text-[var(--app-muted)] transition-colors duration-150 hover:border-[var(--app-muted)] hover:bg-[var(--app-surface)] md:min-h-50 md:min-w-50"
                type="button"
                onClick={() => setIsAdding(true)}
              >
                <FolderPlusIcon
                  className="text-[var(--app-muted)]"
                  size={50}
                  strokeWidth={1}
                />
                <span className="mt-2 text-xs text-[var(--app-muted)]">New folder</span>
              </button>
            )}
          </motion.div>

        </section>
      )}
    </main>
  );
};

export default FolderPage;

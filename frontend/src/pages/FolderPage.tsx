import EmptyStateArt from "@/components/EmptyStateArt";
import LoadingSkeleton from "@/components/LoadingSkeleton";
import { BookStack } from "trazo-stickers";
import { Link } from "react-router-dom";
import { primaryButton, secondaryButton } from "@/styles/buttons";
import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FolderPlusIcon, Loader2, Check, X } from "lucide-react";

import FolderCard, { FOLDER_COLORS } from "@/components/folders/FolderCard";
import { useNoteFilters } from "@/contexts/NoteFiltersContext";
import { useFolders, useCreateFolder } from "@/hooks/useFolder";
import { hashIndex } from "@/utils/noteColors";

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
    <main className="mobile-workspace-page min-h-screen px-4 md:px-6 xl:px-10 pt-20 pb-28 md:pt-20">
      <h1 className="mb-6 mobile-page-title text-[clamp(1.6rem,3vw,2.15rem)] leading-tight font-medium tracking-tight text-[var(--app-text)]">Folders</h1>
      {isLoading ? (
        <LoadingSkeleton label="Loading folders" shape="folders" />
      ) : (
        <section className={folders.length ? "grid grid-cols-[repeat(auto-fill,minmax(min(100%,10rem),1fr))] gap-3 md:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))]" : "grid min-h-[32svh] md:min-h-[45svh] place-items-center"}>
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
                  transition={{ duration: 0.2, delay: Math.min(i, 3) * 0.03 }}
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
            transition={{ duration: 0.2 }}
          >
            {isAdding || !folders.length ? (
              <div className="mx-auto flex w-full max-w-sm flex-col gap-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5">
                {folders.length ? <BookStack size={48} /> : <EmptyStateArt scene="folders" compact />}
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
                        <Loader2 className="motion-safe:animate-spin" size={11} />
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
                className="flex h-full min-h-32 w-full cursor-pointer flex-col items-center justify-center rounded-[var(--app-radius-card)] border border-dashed border-[var(--app-control)] bg-[var(--app-raised)] p-4 text-[var(--app-muted)] transition-colors duration-150 hover:border-[var(--app-muted)] hover:bg-[var(--app-surface)]"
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

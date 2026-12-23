export const platformModifier = /Mac|iPhone|iPad/.test(navigator.platform)
  ? "⌘"
  : "Ctrl";

export const workspaceShortcuts = {
  search: { label: "Search notes and commands", keys: [platformModifier, "K"] },
  create: { label: "Create a note", keys: ["Alt", "Shift", "N"] },
  notes: { label: "Open all notes", keys: ["Alt", "Shift", "L"] },
  help: { label: "Show keyboard shortcuts", keys: [platformModifier, "/"] },
} as const;

export const workspaceShortcut = (
  event: KeyboardEvent,
): keyof typeof workspaceShortcuts | undefined => {
  if (
    event.defaultPrevented ||
    event.repeat ||
    event.isComposing ||
    event.getModifierState("AltGraph")
  )
    return;
  const mod = event.metaKey || event.ctrlKey;
  const key = event.key.toLowerCase();
  if (mod && !event.altKey && !event.shiftKey) {
    if (key === "k") return "search";
    if (key === "/") return "help";
  }
  const target = event.target;
  if (
    target instanceof Element &&
    target.closest("input, textarea, select, [contenteditable=true]")
  )
    return;
  if (mod && !event.altKey && !event.shiftKey && key === "n") return "create";
  if (event.altKey && event.shiftKey && !mod) {
    if (event.code === "KeyN") return "create";
    if (event.code === "KeyL") return "notes";
  }
};

const OPEN_COMMAND_PALETTE_EVENT = "notlify:open-command-palette";
export const OPEN_SHORTCUT_HELP = "notlify:open-shortcut-help";

export const openCommandPalette = () => {
  window.dispatchEvent(new Event(OPEN_COMMAND_PALETTE_EVENT));
};

export const listenForCommandPaletteOpen = (listener: () => void) => {
  window.addEventListener(OPEN_COMMAND_PALETTE_EVENT, listener);

  return () => window.removeEventListener(OPEN_COMMAND_PALETTE_EVENT, listener);
};

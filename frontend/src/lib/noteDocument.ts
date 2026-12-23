export const noteFonts = {
  inter: { label: "Inter", className: "font-sans" },
  georgia: { label: "Georgia", className: "font-[Georgia,serif]" },
  mono: { label: "Monospace", className: "font-mono" },
  dmSans: { label: "DM Sans", className: "font-['DM_Sans',sans-serif]" },
  lora: { label: "Lora", className: "font-['Lora',serif]" },
  nunito: { label: "Nunito", className: "font-['Nunito',sans-serif]" },
  spectral: { label: "Spectral", className: "font-['Spectral',serif]" },
  spaceMono: { label: "Space Mono", className: "font-['Space_Mono',monospace]" },
} as const;

export type NoteFont = keyof typeof noteFonts;
export const noteFontIds = Object.keys(noteFonts) as NoteFont[];

// Font is document formatting. Older notes contain only the editor's HTML.
export const readNoteDocument = (content: string) => {
  for (const font of noteFontIds) {
    const opening = '<div data-note-font="' + font + '">';
    if (content.startsWith(opening) && content.endsWith("</div>")) {
      return { font, html: content.slice(opening.length, -6) };
    }
  }
  return { font: "inter" as const, html: content };
};

export const writeNoteDocument = (font: NoteFont, html: string) => {
  return font === "inter"
    ? html
    : '<div data-note-font="' + font + '">' + html + "</div>";
};

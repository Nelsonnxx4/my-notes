export const noteFonts = {
  inter: { label: "Inter", className: "font-sans" },
  georgia: { label: "Georgia", className: "font-[Georgia,serif]" },
  mono: { label: "Monospace", className: "font-mono" },
} as const;

export type NoteFont = keyof typeof noteFonts;

// Font is document formatting. Older notes contain only the editor's HTML.
export const readNoteDocument = (content: string) => {
  for (const font of ["georgia", "mono"] as const) {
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

import {
  BlueCrayon, BookStack, CrayonBox, Hashtag, HeartHug, Highlighter,
  OpenBook, PaperPlane, SchoolEraser, SixStar, SparkleFour, SpiralNotebook,
  StarOutline, TinyPaperclip, YellowPencil,
} from "trazo-stickers";

const scenes = {
  notes: [SpiralNotebook, YellowPencil, SparkleFour],
  favourites: [HeartHug, SixStar, StarOutline],
  archive: [BookStack, TinyPaperclip, SixStar],
  shared: [PaperPlane, OpenBook, SparkleFour],
  tags: [Hashtag, BlueCrayon, SixStar],
  trash: [SchoolEraser, YellowPencil, SparkleFour],
  folders: [BookStack, CrayonBox, TinyPaperclip],
  tasks: [SpiralNotebook, Highlighter, TinyPaperclip],
} as const;

export default function EmptyStateArt({ scene, compact = false }: { scene: keyof typeof scenes; compact?: boolean }) {
  const [Subject, Tool, Accent] = scenes[scene];
  return (
    <div aria-hidden="true" className={"sticker-scene" + (compact ? " sticker-scene-small" : "")} data-scene={scene}>
      <span className="sticker-sheet" />
      <span className="sticker-tape" />
      <Subject className="sticker-subject" rotate={-8} />
      <Tool className="sticker-tool" rotate={15} />
      <Accent className="sticker-accent" rotate={-15} />
    </div>
  );
}

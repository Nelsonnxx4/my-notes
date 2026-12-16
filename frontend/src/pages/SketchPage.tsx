import { YellowPencil } from "trazo-stickers";
import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Check,
  Eraser,
  Grid2X2,
  Highlighter,
  Minus,
  PenLine,
  Plus,
  Redo2,
  Undo2,
} from "lucide-react";
import { useCreateNote } from "@/hooks/mutations/useCreateNote";
import WorkspaceDialog from "@/components/WorkspaceDialog";
import { primaryButton, secondaryButton } from "@/styles/buttons";

import LeaveDraftDialog, { useDraftNavigation, useEditorDraft } from "@/components/LeaveDraftDialog";
import { papers, type SketchDraft, type Paper, type Tool, type Stroke, type Point } from "@/lib/editorDrafts";
const width = 1200;
const height = 800;
const tools = [
  { id: "pen", label: "Pen", icon: PenLine },
  { id: "marker", label: "Highlighter", icon: Highlighter },
  { id: "eraser", label: "Eraser", icon: Eraser },
] as const;
const iconButton =
  "grid size-11 shrink-0 place-items-center rounded-lg hover:bg-[var(--app-active)] disabled:opacity-35";

const paint = (canvas: HTMLCanvasElement, strokes: Stroke[], paper: Paper) => {
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const stroke of strokes) {
    ctx.globalCompositeOperation =
      stroke.tool === "eraser" ? "destination-out" : "source-over";
    ctx.globalAlpha = stroke.tool === "marker" ? 0.38 : 1;
    ctx.lineWidth = stroke.width * (stroke.tool === "pen" ? 1 : 5);
    ctx.strokeStyle = stroke.color;
    ctx.beginPath();
    const [first] = stroke.points;
    ctx.moveTo(first.x - 0.01, first.y);
    for (const point of stroke.points) ctx.lineTo(point.x, point.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = "#c7d1c9";
  if (paper === "Dots") {
    for (let y = 16; y < height; y += 24)
      for (let x = 16; x < width; x += 24) ctx.fillRect(x, y, 2, 2);
  } else if (paper !== "Plain") {
    for (let y = 16; y < height; y += 24) ctx.fillRect(0, y, width, 1);
    if (paper === "Grid")
      for (let x = 16; x < width; x += 24) ctx.fillRect(x, 0, 1, height);
  }
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = "source-over";
};

const SketchPage = () => {
  const navigate = useNavigate();
  const session = useEditorDraft("sketch");
  const [initial] = useState<SketchDraft>(() => session.restored?.kind === "sketch" ? session.restored : {
    kind: "sketch", title: "Untitled sketch", strokes: [], redo: [], tool: "pen", color: "#191a23", size: 3, paper: "Dots", zoom: 100, includePaper: true,
  });
  const save = useCreateNote(session.onCreated);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<{ pointer: number; stroke: Stroke } | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>(initial.strokes);
  const [redo, setRedo] = useState<Stroke[]>(initial.redo);
  const [tool, setTool] = useState<Tool>(initial.tool);
  const [color, setColor] = useState(initial.color);
  const [size, setSize] = useState(initial.size);
  const [paper, setPaper] = useState<Paper>(initial.paper);
  const [zoom, setZoom] = useState(initial.zoom);
  const [patternOpen, setPatternOpen] = useState(false);
  const [includePaper, setIncludePaper] = useState(initial.includePaper);
  const [title, setTitle] = useState(initial.title);
  const blocker = useDraftNavigation(session, title !== initial.title || paper !== initial.paper || includePaper !== initial.includePaper || strokes !== initial.strokes || redo !== initial.redo);
  const [error, setError] = useState("");
  useLayoutEffect(() => {
    if (canvas.current) paint(canvas.current, strokes, paper);
  }, [strokes, paper]);

  const point = (e: PointerEvent<HTMLCanvasElement>): Point => {
    const box = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - box.left) * width) / box.width,
      y: ((e.clientY - box.top) * height) / box.height,
    };
  };
  const start = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 || drawing.current || save.isPending) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = {
      pointer: e.pointerId,
      stroke: { color, width: size, tool, points: [point(e)] },
    };
    paint(e.currentTarget, [...strokes, drawing.current.stroke], paper);
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const current = drawing.current;
    if (current?.pointer !== e.pointerId) return;
    current.stroke.points.push(point(e));
    paint(e.currentTarget, [...strokes, current.stroke], paper);
  };
  const finish = (e: PointerEvent<HTMLCanvasElement>) => {
    const current = drawing.current;
    if (current?.pointer !== e.pointerId) return;
    drawing.current = null;
    setStrokes((old) => [...old, current.stroke]);
    setRedo([]);
  };
  const submit = () => {
    if (!canvas.current || !strokes.length || save.isPending) return;
    const output = document.createElement("canvas");
    output.width = width;
    output.height = height;
    paint(output, strokes, includePaper ? paper : "Plain");
    let image = output.toDataURL("image/png");
    if (image.length > 950000) image = output.toDataURL("image/webp", 0.8);
    if (image.length > 950000) {
      setError(
        "This sketch is too detailed to save. Reduce the drawing and try again.",
      );
      return;
    }
    save.mutate({
      title: title.trim() || "Untitled sketch",
      content: '<img alt="Sketch" src="' + image + '">',
    });
  };

  return (
    <main className="flex min-h-dvh flex-col pt-16 pb-[calc(var(--note-nav-space,4rem)+.75rem)] min-[1101px]:pb-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 px-3 pb-2 sm:flex sm:flex-wrap sm:px-5">
        <h1 className="text-xl font-semibold">Sketch</h1>
        <input
          aria-label="Sketch title"
          maxLength={255}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="col-span-full row-start-2 min-h-11 min-w-0 flex-1 rounded-lg border border-[var(--app-control)] bg-[var(--app-surface)] px-3 text-base sm:min-w-20 sm:text-sm"
        />
        <button
          className={secondaryButton + " min-h-10 px-3 text-sm"}
          disabled={save.isPending}
          onClick={() => navigate("/notes")}
        >
          Cancel
        </button>
        <button
          className={
            primaryButton +
            " inline-flex min-h-10 items-center gap-1 px-4 text-sm"
          }
          disabled={!strokes.length || save.isPending}
          onClick={submit}
        >
          <Check size={16} />
          {save.isPending ? "Saving…" : "Done"}
        </button>
      </div>
      <div className="mx-2 flex flex-1 flex-col overflow-hidden rounded-xl bg-[var(--app-active)] lg:border lg:border-[var(--app-border)] sm:mx-5">
        <div className="flex flex-wrap items-center gap-1 border-b border-[var(--app-rule)] bg-[var(--app-surface)] px-2 py-1">
          <button
            className={iconButton}
            aria-label="Zoom out"
            disabled={zoom <= 50}
            onClick={() => setZoom(zoom - 25)}
          >
            <Minus size={16} />
          </button>
          <span className="w-11 text-center text-xs">{zoom}%</span>
          <button
            className={iconButton}
            aria-label="Zoom in"
            disabled={zoom >= 200}
            onClick={() => setZoom(zoom + 25)}
          >
            <Plus size={16} />
          </button>
          <button
            className={iconButton}
            aria-label="Undo stroke"
            disabled={!strokes.length}
            onClick={() => {
              setRedo([...redo, strokes[strokes.length - 1]]);
              setStrokes(strokes.slice(0, -1));
            }}
          >
            <Undo2 size={17} />
          </button>
          <button
            className={iconButton}
            aria-label="Redo stroke"
            disabled={!redo.length}
            onClick={() => {
              setStrokes([...strokes, redo[redo.length - 1]]);
              setRedo(redo.slice(0, -1));
            }}
          >
            <Redo2 size={17} />
          </button>
          <button
            className="ml-auto inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm"
            onClick={() => setPatternOpen(true)}
          >
            <Grid2X2 size={16} />
            Paper
          </button>
        </div>
        <div className="flex min-w-0 flex-1 flex-col sm:flex-row">
          <aside
            aria-label="Drawing tools"
            className="flex flex-wrap items-center gap-1 bg-[var(--app-surface)] p-1.5 sm:flex-col"
          >
            {tools.map((t) => (
              <button
                key={t.id}
                aria-label={t.label}
                title={t.label}
                aria-pressed={tool === t.id}
                className={
                  iconButton +
                  (tool === t.id
                    ? " bg-[var(--app-focus-soft)] text-[var(--app-focus)]"
                    : "")
                }
                onClick={() => setTool(t.id)}
              >
                <t.icon size={19} />
              </button>
            ))}
            <input
              aria-label="Ink colour"
              type="color"
              className="m-1 size-8 cursor-pointer"
              value={color}
              onChange={(e) => setColor(e.target.value)}
            />
            <select
              aria-label="Stroke width"
              className="rounded-md bg-[var(--app-raised)] p-1 text-xs"
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
            >
              {[2, 3, 6, 10].map((n) => (
                <option key={n} value={n}>
                  {n} px
                </option>
              ))}
            </select>
          </aside>
          <div className="relative min-w-0 flex-1 overflow-auto p-3 sm:p-6">
            {!strokes.length && <div className="pointer-events-none absolute top-8 left-8 flex items-center gap-2 rounded-lg bg-white px-2 py-1 text-sm text-zinc-700 sm:top-10 sm:left-10"><YellowPencil aria-hidden="true" size={32} />Draw your first stroke</div>}
            <canvas
              ref={canvas}
              aria-label="Sketch canvas"
              width={width}
              height={height}
              style={{ width: zoom + "%" }}
              className="mx-auto block h-auto max-w-none touch-none cursor-crosshair rounded-sm bg-white shadow-sm"
              onPointerDown={start}
              onPointerMove={move}
              onPointerUp={finish}
              onPointerCancel={finish}
              onLostPointerCapture={finish}
            />
          </div>
        </div>
      </div>
      {(save.isError || error) && (
        <p
          role="alert"
          className="px-5 py-2 text-sm text-[var(--app-negative)]"
        >
          {error || "Could not save. Your drawing is still here."}
        </p>
      )}
      <WorkspaceDialog
        title="Background pattern"
        isOpen={patternOpen}
        onClose={() => setPatternOpen(false)}
      >
        <div className="space-y-4 p-5">
          <p className="font-semibold">Background pattern</p>
          <div className="flex flex-wrap gap-2">
            {papers.map((p) => (
              <button
                key={p}
                aria-pressed={paper === p}
                className={
                  secondaryButton +
                  " min-h-11 px-3 aria-pressed:bg-[var(--app-focus-soft)]"
                }
                onClick={() => setPaper(p)}
              >
                {p}
              </button>
            ))}
          </div>
          <label className="flex gap-2 text-sm">
            <input
              type="checkbox"
              checked={includePaper}
              onChange={(e) => setIncludePaper(e.target.checked)}
            />
            Save sketch with pattern
          </label>
          <button
            className={primaryButton + " px-4 py-2"}
            onClick={() => setPatternOpen(false)}
          >
            Apply
          </button>
        </div>
      </WorkspaceDialog>
      {blocker.state === "blocked" && <LeaveDraftDialog kind="sketch" pending={save.isPending} blocker={blocker} discard={session.clear}
        save={() => session.store({ kind: "sketch", title, strokes, redo, tool, color, size, paper, zoom, includePaper })} />}
    </main>
  );
};

export default SketchPage;

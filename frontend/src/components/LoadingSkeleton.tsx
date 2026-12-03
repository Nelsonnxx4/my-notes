type SkeletonShape = "cards" | "folders" | "rows" | "editor" | "form" | "feature";

interface LoadingSkeletonProps {
  shape?: SkeletonShape;
  label: string;
  className?: string;
}

const bar = "block rounded-md bg-[var(--app-active)]";
const surface = "rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)]";

const LoadingSkeleton = ({ shape = "cards", label, className = "" }: LoadingSkeletonProps) => {
  const tiles = shape === "cards" || shape === "folders";
  const form = shape === "form";
  return (
    <div role="status" aria-label={label} className={className}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="pointer-events-none select-none motion-safe:animate-pulse">
        {tiles ? (
          <div className={shape === "folders" ? "grid grid-cols-2 gap-3 md:grid-cols-4" : "grid gap-3 md:grid-cols-2 lg:grid-cols-3"}>
            {Array.from({ length: shape === "folders" ? 4 : 3 }, (_, i) => (
              <div key={i} className={surface + " space-y-3 p-4"}>
                <span className={bar + (shape === "folders" ? " mb-4 size-10" : " mt-1 h-5 w-2/3")} />
                <span className={bar + " h-3 w-4/5"} />
                <span className={bar + " h-3 w-2/5"} />
              </div>
            ))}
          </div>
        ) : shape === "rows" ? (
          <div className="grid gap-2">
            {[0, 1, 2].map(i => <div key={i} className={surface + " flex items-center gap-3 px-3 py-2"}><span className={bar + " size-7"} /><span className={bar + " h-3 w-1/2"} /></div>)}
          </div>
        ) : (
          <div className={surface + (form ? " mx-auto max-w-md space-y-4 p-6" : " space-y-5 p-6 sm:p-8")}>
            <span className={bar + " h-3 w-24"} />
            <span className={bar + " h-8 w-2/3"} />
            {form ? <><span className={bar + " h-11 w-full"} /><span className={bar + " h-11 w-full"} /></> :
              <><span className={bar + " h-3 w-4/5"} /><span className={bar + (shape === "feature" ? " h-10 w-32" : " mb-16 h-3 w-1/2")} /></>}
          </div>
        )}
      </div>
    </div>
  );
};

export default LoadingSkeleton;

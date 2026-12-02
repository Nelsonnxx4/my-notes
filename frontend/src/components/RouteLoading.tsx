const RouteLoading = ({ fullScreen = false }: { fullScreen?: boolean }) => {
  return (
    <div
      className={`grid place-items-center text-sm text-[var(--app-muted)] ${fullScreen ? "min-h-svh" : "min-h-56 pt-20"}`}
      role="status"
    >
      <span className="inline-flex items-center gap-2.5">
        <span aria-hidden="true" className="size-4 rounded-full border-2 border-[var(--app-control)] border-t-[var(--app-focus)] motion-safe:animate-spin" />
        Loading…
      </span>
    </div>
  );
};

export default RouteLoading;

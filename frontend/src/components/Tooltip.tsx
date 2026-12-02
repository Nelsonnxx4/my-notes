import { useEffect, useRef, useState, type ReactNode } from "react";

let tooltipsAreWarm = false;
let warmTimer: number | undefined;

interface TooltipProps {
  label: string;
  children: ReactNode;
}

const Tooltip: React.FC<TooltipProps> = ({ label, children }) => {
  const [open, setOpen] = useState(false);
  const openTimer = useRef<number>();

  useEffect(
    () => () => {
      window.clearTimeout(openTimer.current);
    },
    [],
  );

  const show = () => {
    window.clearTimeout(openTimer.current);
    openTimer.current = window.setTimeout(
      () => {
        tooltipsAreWarm = true;
        setOpen(true);
      },
      tooltipsAreWarm ? 0 : 450,
    );
  };

  const hide = () => {
    window.clearTimeout(openTimer.current);
    setOpen(false);
    window.clearTimeout(warmTimer);
    warmTimer = window.setTimeout(() => {
      tooltipsAreWarm = false;
    }, 900);
  };

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, [open]);

  return (
    <span
      className="relative inline-flex"
      onBlur={hide}
      onFocus={show}
      onMouseEnter={show}
      onMouseLeave={hide}
    >
      {children}
      <span aria-hidden={!open} className="invisible absolute bottom-full left-1/2 z-80 -translate-x-1/2 origin-bottom scale-95 rounded-md border border-[var(--app-border)] bg-[var(--app-text)] px-2 py-1 text-[11px] leading-none whitespace-nowrap text-[var(--app-ground)] opacity-0 transition data-[open=true]:visible data-[open=true]:scale-100 data-[open=true]:opacity-100" data-open={open} role="tooltip">
        {label}
      </span>
    </span>
  );
};

export default Tooltip;

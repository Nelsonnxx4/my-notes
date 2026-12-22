import { type ReactNode, type RefObject, useEffect, useId, useRef } from "react";

interface WorkspaceDialogProps {
  title: string;
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  initialFocusRef?: RefObject<HTMLElement>;
}

const WorkspaceDialog = ({
  title,
  isOpen,
  onClose,
  children,
  className,
  initialFocusRef,
}: WorkspaceDialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
      initialFocusRef?.current?.focus();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [initialFocusRef, isOpen]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className={"workspace-dialog inset-x-0 top-[min(10vh,5rem)] bottom-auto mx-auto max-h-[calc(100dvh-min(10vh,5rem)-env(safe-area-inset-bottom)-1rem)] w-[min(calc(100%-2rem),36rem)] rounded-[18px] border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] shadow-xl backdrop:bg-black/40 " + (className ?? "")}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div>
        <h2 className="sr-only" id={titleId}>{title}</h2>
        {children}
      </div>
    </dialog>
  );
};

export default WorkspaceDialog;

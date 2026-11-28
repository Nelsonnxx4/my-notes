import { type ReactNode, type RefObject, useEffect, useId, useRef } from "react";

interface WorkspaceDialogProps {
  title: string;
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  initialFocusRef?: RefObject<HTMLElement>;
}

export default function WorkspaceDialog({
  title,
  isOpen,
  onClose,
  children,
  className,
  initialFocusRef,
}: WorkspaceDialogProps) {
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
      className={"workspace-dialog " + (className ?? "")}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="workspace-dialog-panel">
        <h2 className="sr-only" id={titleId}>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

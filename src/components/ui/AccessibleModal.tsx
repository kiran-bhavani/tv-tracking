"use client";

import { useEffect, useRef } from 'react';

interface AccessibleModalProps {
  open: boolean;
  onClose: () => void;
  labelledBy?: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Native top-layer `<dialog>` wrapper following modern web guidelines:
 * Uses `showModal()`, `closedby="any"` with pointer-bounds fallback when unsupported,
 * and relies on native top-layer backdrop & Escape handling without `body` scroll hacks.
 */
export default function AccessibleModal({
  open,
  onClose,
  labelledBy,
  children,
  className = '',
}: AccessibleModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pointerStartedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      try {
        dialog.showModal();
      } catch {
        // Already open or detached
      }
    } else if (!open && dialog.open) {
      dialog.close();
    }

    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [open]);

  const isOutsideDialogBox = (e: React.PointerEvent<HTMLDialogElement>): boolean => {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDialogElement>) => {
    if ('closedBy' in HTMLDialogElement.prototype) return;
    pointerStartedOutsideRef.current = e.target === dialogRef.current && isOutsideDialogBox(e);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDialogElement>) => {
    if ('closedBy' in HTMLDialogElement.prototype) return;
    if (pointerStartedOutsideRef.current && e.target === dialogRef.current && isOutsideDialogBox(e)) {
      onClose();
    }
    pointerStartedOutsideRef.current = false;
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={labelledBy}
      onClose={onClose}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      className={`bp-modal-dialog ${className}`}
    >
      {children}
    </dialog>
  );
}

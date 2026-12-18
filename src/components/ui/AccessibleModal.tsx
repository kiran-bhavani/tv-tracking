"use client";

import { useEffect, useRef } from 'react';
import { motion, useDragControls, type PanInfo } from 'framer-motion';
import { triggerHaptic } from '@/lib/haptics';

interface AccessibleModalProps {
  open: boolean;
  onClose: () => void;
  labelledBy?: string;
  children: React.ReactNode;
  className?: string;
  variant?: 'dialog' | 'sheet' | 'fullscreen';
}

/**
 * Native top-layer `<dialog>` wrapper following modern web guidelines:
 * Uses `showModal()`, `closedby="any"` with pointer-bounds fallback when unsupported,
 * and supports native pull-down-to-dismiss on mobile when `variant="sheet"`.
 */
export default function AccessibleModal({
  open,
  onClose,
  labelledBy,
  children,
  className = '',
  variant = 'dialog',
}: AccessibleModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pointerStartedOutsideRef = useRef(false);
  const dragControls = useDragControls();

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

  const handleSheetDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 105 || info.velocity.y > 460) {
      triggerHaptic('light');
      onClose();
    }
  };

  const variantClass =
    variant === 'sheet'
      ? 'bp-modal-dialog bp-modal-sheet'
      : variant === 'fullscreen'
        ? 'bp-modal-dialog w-screen h-dvh max-w-none max-h-none m-0'
        : 'bp-modal-dialog';

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={labelledBy}
      onClose={onClose}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      className={`${variantClass} ${className}`}
    >
      {variant === 'sheet' ? (
        <motion.div
          drag="y"
          dragControls={dragControls}
          dragListener={false}
          dragConstraints={{ top: 0, bottom: 320 }}
          dragElastic={{ top: 0.04, bottom: 0.45 }}
          onDragEnd={handleSheetDragEnd}
          className="relative flex flex-col w-full max-h-[92dvh] sm:max-h-[88dvh] rounded-t-2xl sm:rounded-2xl bg-[var(--md-sys-color-surface)]/95 backdrop-blur-2xl border border-[var(--bp-glass-border)] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)]"
        >
          {/* Native Pull-Down Handle (Mobile Sheet) */}
          <div
            onPointerDown={(e) => dragControls.start(e)}
            className="sm:hidden flex items-center justify-center pt-3 pb-2 cursor-grab active:cursor-grabbing touch-none shrink-0"
            aria-hidden="true"
          >
            <div className="w-10 h-1.5 rounded-full bg-[var(--md-sys-color-on-surface-variant)]/35" />
          </div>
          {children}
        </motion.div>
      ) : variant === 'dialog' ? (
        <div className="rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--bp-glass-border)] shadow-2xl overflow-hidden">
          {children}
        </div>
      ) : (
        children
      )}
    </dialog>
  );
}

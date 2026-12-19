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
  unstyled?: boolean;
  locked?: boolean;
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
  unstyled = false,
  locked = false,
}: AccessibleModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pointerStartedOutsideRef = useRef(false);
  const closingProgrammaticallyRef = useRef(false);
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
      closingProgrammaticallyRef.current = true;
      dialog.close();
      closingProgrammaticallyRef.current = false;
    }

    return () => {
      if (dialog.open) {
        closingProgrammaticallyRef.current = true;
        dialog.close();
        closingProgrammaticallyRef.current = false;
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

  const handleCancel = (e: React.SyntheticEvent<HTMLDialogElement>) => {
    if (locked) {
      e.preventDefault();
    }
  };

  const handleNativeClose = () => {
    if (closingProgrammaticallyRef.current) return;
    if (locked) {
      try {
        dialogRef.current?.showModal();
      } catch {
        // Ignore if detached
      }
      return;
    }
    onClose();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDialogElement>) => {
    if (locked || 'closedBy' in HTMLDialogElement.prototype) return;
    pointerStartedOutsideRef.current = e.target === dialogRef.current && isOutsideDialogBox(e);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDialogElement>) => {
    if (locked || 'closedBy' in HTMLDialogElement.prototype) return;
    if (pointerStartedOutsideRef.current && e.target === dialogRef.current && isOutsideDialogBox(e)) {
      onClose();
    }
    pointerStartedOutsideRef.current = false;
  };

  const handleSheetDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (locked) return;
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
      closedby={locked ? 'none' : 'any'}
      aria-labelledby={labelledBy}
      onCancel={handleCancel}
      onClose={handleNativeClose}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      className={`${variantClass} ${className}`}
    >
      {variant === 'sheet' ? (
        <motion.div
          drag={locked ? false : 'y'}
          dragControls={dragControls}
          dragListener={false}
          dragConstraints={{ top: 0, bottom: 320 }}
          dragElastic={{ top: 0.04, bottom: 0.45 }}
          onDragEnd={handleSheetDragEnd}
          className={`relative flex flex-col w-full max-h-[92dvh] sm:max-h-[88dvh] rounded-t-[2rem] sm:rounded-[2rem] glass-tier-2 shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)] ${
            unstyled ? '!bg-transparent !border-0 !shadow-none !backdrop-blur-none' : ''
          }`}
        >
          {!unstyled && (
            <div
              onPointerDown={(e) => dragControls.start(e)}
              className="sm:hidden flex items-center justify-center pt-3 pb-1 cursor-grab active:cursor-grabbing touch-none shrink-0"
              aria-hidden="true"
            >
              <div className="w-10 h-1.5 rounded-full bg-[var(--md-sys-color-on-surface-variant)]/35" />
            </div>
          )}
          {children}
        </motion.div>
      ) : variant === 'dialog' ? (
        unstyled ? (
          children
        ) : (
          <div className="rounded-[2rem] glass-tier-2 shadow-2xl overflow-hidden">
            {children}
          </div>
        )
      ) : (
        children
      )}
    </dialog>
  );
}

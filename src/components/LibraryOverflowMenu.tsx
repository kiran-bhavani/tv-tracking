"use client";

import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface LibraryOverflowAction {
  label: string;
  icon: string;
  onClick: () => void;
  tone?: 'neutral' | 'warning' | 'danger';
}

export default function LibraryOverflowMenu({
  label,
  actions,
}: {
  label: string;
  actions: LibraryOverflowAction[];
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const menuId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const update = () => {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;
      setCoords({
        top: rect.bottom + 8,
        left: Math.max(8, rect.right - 168),
      });
    };
    update();
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node;
      if (buttonRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onPointer);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('mousedown', onPointer);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        data-focusable="true"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={label}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOpen((value) => !value);
        }}
        className="w-11 h-11 rounded-full glass-tier-2 text-[var(--md-sys-color-on-surface)] flex items-center justify-center hover:bg-[var(--bp-surface-hover)] liquid-spring"
      >
        <span className="material-symbols-rounded text-[20px]" aria-hidden="true">more_vert</span>
      </button>
      {open && typeof document !== 'undefined' && createPortal(
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          style={{ top: coords.top, left: coords.left }}
          className="fixed z-[80] min-w-[10.5rem] rounded-2xl glass-tier-2 border border-[var(--bp-glass-border)] p-1.5 shadow-xl"
        >
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              role="menuitem"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setOpen(false);
                action.onClick();
              }}
              className={`w-full min-h-11 px-3 rounded-xl flex items-center gap-2 text-[13px] font-semibold text-left hover:bg-[var(--bp-surface-hover)] ${
                action.tone === 'danger'
                  ? 'text-rose-600'
                  : action.tone === 'warning'
                    ? 'text-[var(--md-sys-color-primary)]'
                    : 'text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              <span className="material-symbols-rounded text-[18px]" aria-hidden="true">{action.icon}</span>
              {action.label}
            </button>
          ))}
        </div>,
        document.body
      )}
    </>
  );
}

import type { KeyboardEvent } from 'react';

/**
 * Standard ARIA tablist keyboard navigation (ArrowLeft / ArrowRight / Home / End).
 * Moves focus and activates the next/previous tab immediately.
 */
export function handleTabListKeyDown(e: KeyboardEvent<HTMLElement>) {
  const target = e.target as HTMLElement | null;
  if (!target || target.getAttribute('role') !== 'tab') return;

  const tablist = e.currentTarget;
  const tabs = Array.from(tablist.querySelectorAll<HTMLElement>('[role="tab"]:not([disabled])'));
  if (tabs.length === 0) return;

  const idx = tabs.indexOf(target);
  if (idx === -1) return;

  let nextIdx: number | null = null;
  if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
  else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
  else if (e.key === 'Home') nextIdx = 0;
  else if (e.key === 'End') nextIdx = tabs.length - 1;

  if (nextIdx !== null) {
    e.preventDefault();
    const nextTab = tabs[nextIdx];
    nextTab.focus();
    nextTab.click();
  }
}

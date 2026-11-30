"use client";

import { useEffect } from 'react';

type Direction = 'up' | 'down' | 'left' | 'right';

function isVisible(el: HTMLElement): boolean {
  if (el.hasAttribute('disabled') || el.getAttribute('aria-hidden') === 'true') return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function getFocusableElements(scope: ParentNode): HTMLElement[] {
  const marked = Array.from(scope.querySelectorAll<HTMLElement>('[data-focusable="true"]')).filter(isVisible);
  if (marked.length > 0) return marked;
  return Array.from(
    scope.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), [tabindex]:not([tabindex="-1"])')
  ).filter(isVisible);
}

function findNearestCandidate(
  current: HTMLElement,
  candidates: HTMLElement[],
  dir: Direction
): HTMLElement | null {
  const cur = current.getBoundingClientRect();
  const cx = cur.left + cur.width / 2;
  const cy = cur.top + cur.height / 2;

  let best: HTMLElement | null = null;
  let bestScore = Infinity;

  for (const el of candidates) {
    if (el === current) continue;
    const rect = el.getBoundingClientRect();
    const ex = rect.left + rect.width / 2;
    const ey = rect.top + rect.height / 2;
    const dx = ex - cx;
    const dy = ey - cy;

    let primary = 0;
    let secondary = 0;

    if (dir === 'right') {
      if (dx <= 8) continue;
      primary = dx;
      secondary = Math.abs(dy);
    } else if (dir === 'left') {
      if (dx >= -8) continue;
      primary = -dx;
      secondary = Math.abs(dy);
    } else if (dir === 'down') {
      if (dy <= 8) continue;
      primary = dy;
      secondary = Math.abs(dx);
    } else {
      if (dy >= -8) continue;
      primary = -dy;
      secondary = Math.abs(dx);
    }

    // Strongly favor aligned items on the orthogonal axis
    const score = primary + secondary * 2.4;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }

  return best;
}

/**
 * Geometric nearest-neighbor D-pad / Arrow-key spatial navigation for 10-foot TV & keyboard power users.
 */
export function useSpatialNavigation(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }

      const dirMap: Record<string, Direction> = {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right',
      };

      const dir = dirMap[e.key];
      if (!dir) {
        if (e.key === 'Escape') {
          const openDialog = document.querySelector('dialog[open]') as HTMLDialogElement | null;
          if (openDialog) {
            openDialog.close();
          }
        }
        return;
      }

      const openDialog = document.querySelector('dialog[open]');
      const scope: ParentNode = openDialog || document;
      const candidates = getFocusableElements(scope);
      if (candidates.length === 0) return;

      const active = document.activeElement as HTMLElement | null;
      const current = active && candidates.includes(active) ? active : null;

      e.preventDefault();

      if (!current) {
        const first = candidates[0];
        first.focus({ preventScroll: true });
        first.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
        return;
      }

      const next = findNearestCandidate(current, candidates, dir);
      if (next) {
        next.focus({ preventScroll: true });
        next.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled]);
}

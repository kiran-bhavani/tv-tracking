export type HapticStyle = 'light' | 'success' | 'warning';

const PATTERNS: Record<HapticStyle, number | number[]> = {
  light: 12,
  success: [14, 40, 22],
  warning: [28, 35, 28],
};

/**
 * Triggers subtle tactile feedback on supported mobile browsers without throwing
 * on desktop/SSR or when reduced motion / user gesture rules block vibration.
 */
export function triggerHaptic(style: HapticStyle = 'light'): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (typeof navigator.vibrate !== 'function') return;
  try {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    navigator.vibrate(PATTERNS[style]);
  } catch {
    // Ignore blocked vibration calls
  }
}

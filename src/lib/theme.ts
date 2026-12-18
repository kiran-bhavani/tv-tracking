import type { ThemePreference } from '@/store/useStore';

export function applyThemePreference(pref: ThemePreference) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem('bingepulse-color-scheme', pref);
  } catch {
    // Ignore storage errors
  }
  // Clear any inline style.colorScheme so CSS :root + @custom-variant dark stay in sync
  document.documentElement.style.removeProperty('color-scheme');
  const content = pref === 'system' ? 'light dark' : pref;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', content);
  }
}

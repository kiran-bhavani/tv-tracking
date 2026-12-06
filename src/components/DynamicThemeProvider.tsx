"use client";

import { useEffect, useState } from 'react';
import { FastAverageColor } from 'fast-average-color';
import { useStore } from '@/store/useStore';

function clearDynamicAura() {
  if (typeof document === 'undefined') return;
  document.documentElement.style.removeProperty('--bp-aura-color');
}

/**
 * Extracts a subtle ambient aura glow from poster artwork into `--bp-aura-color`
 * while keeping all interactive UI buttons, cards, and progress bars locked to Cinema Crimson & Ice.
 */
export default function DynamicThemeProvider({
  imageUrl,
  children,
}: {
  imageUrl?: string;
  children?: React.ReactNode;
}) {
  const themePreference = useStore((state) => state.themePreference || 'dark');
  const [systemDark, setSystemDark] = useState(true);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemDark(mediaQuery.matches);
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  const isDark = themePreference === 'dark' ? true : themePreference === 'light' ? false : systemDark;

  useEffect(() => {
    if (!imageUrl) {
      clearDynamicAura();
      return;
    }

    let active = true;
    let objectUrl: string | null = null;
    const fac = new FastAverageColor();

    async function extractAndApply() {
      try {
        const tinyUrl = imageUrl!.replace(/\/t\/p\/(?:original|w\d+|h\d+)\//, '/t/p/w92/');
        const res = await fetch(tinyUrl, { mode: 'cors', cache: 'force-cache', signal: AbortSignal.timeout(5000) });
        if (!res.ok || !active) return;
        const blob = await res.blob();
        objectUrl = URL.createObjectURL(blob);

        const img = new Image();
        img.src = objectUrl;
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('Image decode failed'));
        });

        if (!active) return;
        const color = fac.getColor(img);
        const [rawR, rawG, rawB] = color.value;
        document.documentElement.style.setProperty(
          '--bp-aura-color',
          `rgba(${rawR}, ${rawG}, ${rawB}, ${isDark ? '0.26' : '0.16'})`
        );
      } catch {
        // Silently fall back to Crimson & Ice aura default
      } finally {
        if (objectUrl) {
          URL.revokeObjectURL(objectUrl);
          objectUrl = null;
        }
        fac.destroy();
      }
    }

    extractAndApply();

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      clearDynamicAura();
    };
  }, [imageUrl, isDark]);

  return <>{children}</>;
}

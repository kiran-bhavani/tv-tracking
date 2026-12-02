"use client";

import { useEffect, useState } from 'react';
import { FastAverageColor } from 'fast-average-color';
import { useStore } from '@/store/useStore';

function clearDynamicThemeTokens() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.removeProperty('--bp-aura-color');
  root.style.removeProperty('--md-sys-color-primary');
  root.style.removeProperty('--md-sys-color-primary-container');
  root.style.removeProperty('--md-sys-color-on-primary-container');
}

function clampLuminanceForTheme(r: number, g: number, b: number, isDark: boolean) {
  // Ensure extracted accent maintains crisp readability against Obsidian dark or Alabaster light
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (isDark && lum < 0.48) {
    const boost = 0.56 / Math.max(lum, 0.12);
    return {
      r: Math.min(255, Math.round(r * boost + 36)),
      g: Math.min(255, Math.round(g * boost + 36)),
      b: Math.min(255, Math.round(b * boost + 36)),
    };
  }
  if (!isDark && lum > 0.62) {
    const scale = 0.45 / lum;
    return {
      r: Math.max(20, Math.round(r * scale)),
      g: Math.max(20, Math.round(g * scale)),
      b: Math.max(20, Math.round(b * scale)),
    };
  }
  return { r, g, b };
}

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
      clearDynamicThemeTokens();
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
        const { r, g, b } = clampLuminanceForTheme(rawR, rawG, rawB, isDark);

        const root = document.documentElement;
        root.style.setProperty('--bp-aura-color', `rgba(${rawR}, ${rawG}, ${rawB}, ${isDark ? '0.28' : '0.18'})`);
        root.style.setProperty('--md-sys-color-primary', `rgb(${r}, ${g}, ${b})`);
        root.style.setProperty(
          '--md-sys-color-primary-container',
          isDark ? `rgba(${rawR}, ${rawG}, ${rawB}, 0.24)` : `rgba(${rawR}, ${rawG}, ${rawB}, 0.14)`
        );
        root.style.setProperty(
          '--md-sys-color-on-primary-container',
          isDark ? `rgb(${Math.min(255, r + 50)}, ${Math.min(255, g + 50)}, ${Math.min(255, b + 50)})` : `rgb(${r}, ${g}, ${b})`
        );
      } catch {
        // Silently fall back to Liquid Obsidian Coral defaults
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
      clearDynamicThemeTokens();
    };
  }, [imageUrl, isDark]);

  return <>{children}</>;
}

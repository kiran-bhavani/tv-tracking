"use client";

import { useEffect } from 'react';
import { FastAverageColor } from 'fast-average-color';
import { themeFromSourceColor, applyTheme } from '@material/material-color-utilities';

// Fallback baseline colors
const BASELINE_COLOR = '#6750A4';

export default function DynamicThemeProvider({ imageUrl, children }: { imageUrl?: string, children?: React.ReactNode }) {
  useEffect(() => {
    let active = true;

    const resetTheme = () => {
      document.body.removeAttribute('style'); // Clear inline styles
    };

    if (!imageUrl) {
      resetTheme();
      return;
    }

    const fac = new FastAverageColor();
    
    // We create a temporary Image to avoid CORS issues if possible, 
    // but TMDB images have CORS headers.
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.src = imageUrl;

    img.onload = () => {
      if (!active) return;
      try {
        const color = fac.getColor(img);
        const argb = parseInt(color.hex.replace('#', ''), 16) | 0xFF000000;
        
        // Generate M3 Theme
        const theme = themeFromSourceColor(argb);
        
        // Apply it to document.body (so it overrides :root globals.css variables)
        applyTheme(theme, { target: document.body, dark: window.matchMedia('(prefers-color-scheme: dark)').matches });

        // Setup a listener for system dark mode changes to re-apply the theme dynamically
        const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
        const handler = (e: MediaQueryListEvent) => {
          if (active) applyTheme(theme, { target: document.body, dark: e.matches });
        };
        mediaQuery.addEventListener('change', handler);
        return () => mediaQuery.removeEventListener('change', handler);
      } catch (err) {
        console.error("Failed to generate dynamic theme:", err);
      }
    };

    img.onerror = () => {
      console.error("Failed to load image for dynamic theme:", imageUrl);
    };

    return () => {
      active = false;
      resetTheme();
    };
  }, [imageUrl]);

  return <>{children}</>;
}

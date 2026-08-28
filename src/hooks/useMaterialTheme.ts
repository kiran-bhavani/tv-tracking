"use client";

import { useEffect, useState } from 'react';
import { themeFromImage, applyTheme, Theme } from '@material/material-color-utilities';

export function useMaterialTheme(imageUrl: string | null | undefined, isDark = true) {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    if (!imageUrl) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = imageUrl;

    img.onload = async () => {
      try {
        const generatedTheme = await themeFromImage(img);
        setTheme(generatedTheme);
        
        // Apply theme to the document root
        applyTheme(generatedTheme, { target: document.body, dark: isDark });
      } catch (error) {
        console.error("Failed to extract theme from image", error);
      }
    };
  }, [imageUrl, isDark]);

  return theme;
}

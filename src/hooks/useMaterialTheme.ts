"use client";

import { useEffect, useState } from 'react';
import { themeFromImage, applyTheme, Theme } from '@material/material-color-utilities';

export function useMaterialTheme(imageUrl: string | null | undefined, isDark = true) {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    if (!imageUrl) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    
    // Proxy through Next.js image optimization to bypass CORS and shrink size
    const proxyUrl = imageUrl.startsWith('http') 
      ? `/_next/image?url=${encodeURIComponent(imageUrl)}&w=256&q=75` 
      : imageUrl;
      
    img.src = proxyUrl;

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

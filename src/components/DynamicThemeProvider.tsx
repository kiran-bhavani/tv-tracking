"use client";

import { useMaterialTheme } from "@/hooks/useMaterialTheme";

export default function DynamicThemeProvider({ imageUrl, children }: { imageUrl: string; children: React.ReactNode }) {
  useMaterialTheme(imageUrl, true); // true for dark mode
  
  return <>{children}</>;
}

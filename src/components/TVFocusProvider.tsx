"use client";

import { useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { useStore } from '@/store/useStore';
import { useSpatialNavigation } from '@/hooks/useSpatialNavigation';

const SMART_TV_UA_REGEX = /(Tizen|WebOS|SmartTV|AppleTV|Android TV|GoogleTV|BRAVIA|AFT|Roku|FireTV)/i;

export default function TVFocusProvider({ children }: { children: React.ReactNode }) {
  const tvModePreference = useStore((s) => s.tvModePreference);
  const [isTvLayout, setIsTvLayout] = useState(false);

  useEffect(() => {
    const computeLayout = () => {
      if (tvModePreference === 'tv') {
        setIsTvLayout(true);
        return;
      }
      if (tvModePreference === 'standard') {
        setIsTvLayout(false);
        return;
      }
      const tvAgent = SMART_TV_UA_REGEX.test(navigator.userAgent || '');
      setIsTvLayout(tvAgent);
    };

    computeLayout();
  }, [tvModePreference]);

  useEffect(() => {
    document.documentElement.dataset.layout = isTvLayout ? 'tv' : 'standard';
  }, [isTvLayout]);

  useSpatialNavigation(isTvLayout);

  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

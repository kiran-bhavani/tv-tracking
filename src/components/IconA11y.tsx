"use client";

import { useEffect } from 'react';

export default function IconA11y() {
  useEffect(() => {
    const mark = () => {
      document.querySelectorAll('.material-symbols-rounded:not([aria-hidden]):not([aria-label])').forEach((icon) => {
        icon.setAttribute('aria-hidden', 'true');
      });
    };
    mark();
    const observer = new MutationObserver(mark);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return null;
}

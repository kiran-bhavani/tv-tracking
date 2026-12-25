'use client';

import { useSyncExternalStore } from 'react';
import { useStore } from '@/store/useStore';

function subscribe(onStoreChange: () => void) {
  return useStore.persist.onFinishHydration(() => {
    onStoreChange();
  });
}

export function useStoreHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => useStore.persist.hasHydrated(),
    () => false
  );
}

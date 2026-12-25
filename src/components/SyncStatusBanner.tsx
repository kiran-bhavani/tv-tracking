"use client";

import { useEffect, useState } from 'react';
import { subscribeSyncStatus, type SyncState } from '@/lib/syncStatus';
import { useAuth } from '@/contexts/AuthContext';

export default function SyncStatusBanner() {
  const { user } = useAuth();
  const [state, setState] = useState<SyncState>('idle');
  const [message, setMessage] = useState<string | undefined>();

  useEffect(() => subscribeSyncStatus((next, msg) => {
    setState(next);
    setMessage(msg);
  }), []);

  if (!user || state === 'idle' || state === 'synced') return null;

  return (
    <div
      role="status"
      className="fixed top-[max(0.5rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[180] px-3 py-1.5 rounded-full glass-tier-2 text-[12px] font-semibold text-[var(--md-sys-color-on-surface)]"
    >
      {state === 'syncing' ? 'Syncing library…' : message || 'Sync failed. Retrying…'}
    </div>
  );
}

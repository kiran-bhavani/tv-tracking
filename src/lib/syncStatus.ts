export type SyncState = 'idle' | 'syncing' | 'synced' | 'error';

type Listener = (state: SyncState, message?: string) => void;

let current: SyncState = 'idle';
let currentMessage: string | undefined;
const listeners = new Set<Listener>();

export function getSyncStatus() {
  return { state: current, message: currentMessage };
}

export function setSyncStatus(state: SyncState, message?: string) {
  current = state;
  currentMessage = message;
  listeners.forEach((cb) => cb(state, message));
}

export function subscribeSyncStatus(cb: Listener) {
  listeners.add(cb);
  cb(current, currentMessage);
  return () => {
    listeners.delete(cb);
  };
}

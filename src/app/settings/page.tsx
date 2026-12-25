"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { useAuth } from '@/contexts/AuthContext';
import { useStore, ThemePreference } from '@/store/useStore';
import { auth, db } from '@/lib/firebase';
import { cacheManager } from '@/lib/cache';
import {
  signOut,
  deleteUser,
  reauthenticateWithPopup,
  GoogleAuthProvider,
  EmailAuthProvider,
  reauthenticateWithCredential,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { deleteAccountCloudData } from '@/lib/accountCleanup';
import { motion, AnimatePresence } from 'framer-motion';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { parseLibraryImport } from '@/lib/importers';
import { getMediaKey, dedupeWatchedEpisodes } from '@/lib/utils';
import { searchMulti } from '@/lib/tmdb-client';
import AccessibleModal from '@/components/ui/AccessibleModal';
import { applyThemePreference } from '@/lib/theme';

// ── Toast ─────────────────────────────────────────────────────────────────────
function Toast({ message, type, onDismiss }: { message: string; type: 'success' | 'error'; onDismiss: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 4000);
    return () => clearTimeout(t);
  }, [onDismiss]);
  return (
    <motion.div
      role="status"
      initial={{ opacity: 0, y: -20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -20, scale: 0.95 }}
      className={`fixed top-4 left-4 right-4 max-w-md mx-auto z-[100] flex items-center gap-3 p-4 rounded-[var(--radius-lg)] shadow-sm border ${
        type === 'success'
          ? 'bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)]/20 text-[var(--md-sys-color-on-primary-container)]'
          : 'bg-[var(--md-sys-color-error-container)] border-[var(--md-sys-color-error)]/20 text-[var(--md-sys-color-on-error-container)]'
      }`}
    >
      <span className="material-symbols-rounded text-[20px] flex-shrink-0">
        {type === 'success' ? 'check_circle' : 'error'}
      </span>
      <p className="text-[14px] font-medium flex-1">{message}</p>
      <button type="button" onClick={onDismiss} aria-label="Dismiss notification" className="p-1 opacity-80 hover:opacity-100">
        <span className="material-symbols-rounded text-[18px]">close</span>
      </button>
    </motion.div>
  );
}

// ── Section Header ─────────────────────────────────────────────────────────────
function SectionLabel({ label }: { label: string }) {
  return (
    <p className="text-[12px] font-bold text-[var(--md-sys-color-primary)] uppercase tracking-[0.1em] px-1 mb-2">
      {label}
    </p>
  );
}

// ── Setting Row ────────────────────────────────────────────────────────────────
function SettingRow({
  icon, iconBg, label, subtitle, onClick, rightSlot, destructive = false, disabled = false,
}: {
  icon: string;
  iconBg: string;
  label: string;
  subtitle?: string;
  onClick?: () => void;
  rightSlot?: React.ReactNode;
  destructive?: boolean;
  disabled?: boolean;
}) {
  const isClickable = !!onClick && !disabled;
  const RowTag = isClickable ? 'button' : 'div';
  return (
    <RowTag
      {...(isClickable ? { type: 'button' as const, disabled } : {})}
      onClick={!disabled ? onClick : undefined}
      className={`w-full flex items-center gap-4 px-4 py-3.5 transition-colors text-left group select-none
        ${isClickable ? (destructive ? 'hover:bg-[var(--md-sys-color-error-container)] active:opacity-80 cursor-pointer' : 'hover:bg-[var(--md-sys-color-surface-container-high)] active:opacity-80 cursor-pointer') : 'cursor-default'}
        ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
      `}
    >
      <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${iconBg}`}>
        <span className="material-symbols-rounded text-[20px] text-inherit" aria-hidden="true">{icon}</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className={`text-[14px] font-medium leading-tight ${destructive ? 'text-[var(--md-sys-color-error)]' : 'text-[var(--md-sys-color-on-surface)]'}`}>
          {label}
        </p>
        {subtitle && (
          <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-snug">{subtitle}</p>
        )}
      </div>
      {rightSlot ?? (isClickable && !destructive && (
        <span className="material-symbols-rounded text-[20px] text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-on-surface)] transition-colors flex-shrink-0" aria-hidden="true">
          chevron_right
        </span>
      ))}
    </RowTag>
  );
}

// ── Card Container ─────────────────────────────────────────────────────────────
function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="glass-tier-1 rounded-[2rem] overflow-hidden divide-y divide-white/10">
      {children}
    </div>
  );
}

// ── Toggle ─────────────────────────────────────────────────────────────────────
function Toggle({
  enabled,
  loading,
  disabled = false,
  label,
  onToggle,
}: {
  enabled: boolean;
  loading?: boolean;
  disabled?: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      aria-label={label}
      onClick={onToggle}
      disabled={disabled || loading}
      className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors flex-shrink-0
        ${enabled ? 'bg-[var(--md-sys-color-primary-container)]' : 'bg-[var(--bp-surface-subtle)] border border-[var(--bp-divider)]'}
        ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
    >
      {loading ? (
        <span className="material-symbols-rounded w-3 h-3 animate-spin text-[var(--md-sys-color-on-surface)] mx-auto text-[12px]">sync</span>
      ) : (
        <span
          className={`inline-block h-5 w-5 transform rounded-full shadow transition-transform
            ${enabled ? 'translate-x-6 bg-[var(--md-sys-color-on-primary-fixed)]' : 'translate-x-1 bg-[var(--md-sys-color-on-surface-variant)]'}`}
        />
      )}
    </button>
  );
}

// ── Delete / Reauth Modals ─────────────────────────────────────────────────────
function ConfirmDeleteModal({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <AccessibleModal
      open={true}
      onClose={onCancel}
      labelledBy="confirm-delete-account-title"
      variant="dialog"
      className="!max-w-sm"
    >
      <div className="p-6">
        <div className="w-14 h-14 rounded-full bg-[var(--md-sys-color-error-container)] flex items-center justify-center mb-4 mx-auto">
          <span className="material-symbols-rounded text-[28px] text-[var(--md-sys-color-error)]">delete</span>
        </div>
        <h3 id="confirm-delete-account-title" className="text-xl font-medium text-center mb-2 text-[var(--md-sys-color-on-surface)]">Delete Account?</h3>
        <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] text-center mb-6 leading-relaxed">
          This cannot be undone. Your watchlist, episodes, and lists will be permanently erased.
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 min-h-11 py-3 bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] font-bold rounded-xl text-sm hover:opacity-90 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 min-h-11 py-3 bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)] font-bold rounded-xl text-sm hover:opacity-90 transition-colors"
          >
            Delete
          </button>
        </div>
      </div>
    </AccessibleModal>
  );
}

function PasswordModal({ error, deleting, onConfirm, onCancel }: {
  error: string; deleting: boolean;
  onConfirm: (pw: string) => void; onCancel: () => void;
}) {
  const [pw, setPw] = useState('');
  return (
    <AccessibleModal
      open={true}
      onClose={deleting ? () => {} : onCancel}
      locked={deleting}
      labelledBy="verify-identity-title"
      variant="dialog"
      className="!max-w-sm"
    >
      <div className="p-6">
        <div className="w-14 h-14 rounded-[var(--radius-lg)] bg-[var(--md-sys-color-error-container)] flex items-center justify-center mb-4 mx-auto">
          <span className="material-symbols-rounded text-[28px] text-[var(--md-sys-color-error)]">key</span>
        </div>
        <h3 id="verify-identity-title" className="text-[18px] font-medium text-[var(--md-sys-color-on-surface)] text-center mb-1">Verify Identity</h3>
        <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] text-center mb-5">Enter your password to confirm deletion.</p>
        <input
          type="password"
          autoComplete="current-password"
          value={pw}
          onChange={e => setPw(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && pw && !deleting && onConfirm(pw)}
          placeholder="Your password"
          className="w-full bg-[var(--md-sys-color-surface-container-highest)] border border-[var(--md-sys-color-outline-variant)]/50 rounded-[var(--radius-lg)] px-4 py-3 text-[14px] text-[var(--md-sys-color-on-surface)] placeholder-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:border-[var(--md-sys-color-error)] transition-colors mb-2"
          autoFocus
        />
        {error && <p role="alert" className="text-[12px] text-[var(--md-sys-color-error)] font-medium mb-4 text-center">{error}</p>}
        <div className="flex gap-3 mt-3">
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="flex-1 min-h-11 py-3 bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] font-medium rounded-[var(--radius-full)] text-[14px] hover:opacity-90 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(pw)}
            disabled={!pw || deleting}
            className="flex-1 min-h-11 py-3 bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)] font-medium rounded-[var(--radius-full)] text-[14px] flex items-center justify-center disabled:opacity-50 transition-colors"
          >
            {deleting ? <span className="material-symbols-rounded text-[16px] animate-spin">sync</span> : 'Confirm'}
          </button>
        </div>
      </div>
    </AccessibleModal>
  );
}

function applyColorSchemePreference(pref: ThemePreference) {
  applyThemePreference(pref);
}

// ── Main Page ──────────────────────────────────────────────────────────────────
export default function SettingsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { isInstallable, promptInstall } = usePWAInstall();
  const {
    countryCode,
    language,
    timezone,
    isRegionOverridden,
    setRegionPreferences,
    themePreference,
    setThemePreference,
    tvModePreference,
    setTvModePreference,
    hideSpoilers,
    setHideSpoilers,
    watchlistPublic,
    setWatchlistPublic,
  } = useStore();

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const showToast = useCallback((message: string, type: 'success' | 'error') => setToast({ message, type }), []);

  const [traktConfigured, setTraktConfigured] = useState(false);
  const [traktClientId, setTraktClientId] = useState<string | null>(null);
  const [traktUsername, setTraktUsername] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch('/api/trakt/status')
      .then((res) => res.json())
      .then((data) => {
        setTraktConfigured(Boolean(data.configured));
        setTraktClientId(data.clientId || null);
      })
      .catch(() => setTraktConfigured(false));
  }, []);

  useEffect(() => {
    if (!user) {
      setTraktUsername('');
      return;
    }
    getDoc(doc(db, 'users', user.uid))
      .then((snap) => setTraktUsername(String(snap.data()?.traktUsername || '')))
      .catch(() => setTraktUsername(''));
  }, [user]);

  const handleTraktConnect = () => {
    if (!user) {
      showToast('Sign in to connect Trakt.', 'error');
      return;
    }
    if (!traktConfigured || !traktClientId) {
      showToast('Trakt connect is unavailable until TRAKT_CLIENT_ID and TRAKT_CLIENT_SECRET are set.', 'error');
      return;
    }
    const redirectUri = `${window.location.origin}/trakt/callback`;
    window.location.href = `https://trakt.tv/oauth/authorize?response_type=code&client_id=${encodeURIComponent(traktClientId)}&redirect_uri=${encodeURIComponent(redirectUri)}`;
  };

  const handleTraktDisconnect = async () => {
    if (!user) return;
    await setDoc(
      doc(db, 'users', user.uid),
      {
        traktAccessToken: '',
        traktRefreshToken: '',
        traktUsername: '',
        traktTokenExpiresAt: 0,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    setTraktUsername('');
    showToast('Trakt disconnected.', 'success');
  };

  const handleInstallClick = async () => {
    const result = await promptInstall();
    if (result === 'manual_ios') {
      showToast("To install on iOS or unsupported browsers, open Share > Add to Home Screen.", 'success');
    } else if (result === 'accepted') {
      showToast('Installing BingePulse to your home screen!', 'success');
    }
  };

  const handleThemeChange = (nextPref: ThemePreference) => {
    setThemePreference(nextPref);
    applyColorSchemePreference(nextPref);
    showToast(`Theme set to ${nextPref === 'system' ? 'System' : nextPref === 'light' ? 'Light' : 'Dark'}.`, 'success');
  };

  const handleSignOut = async () => {
    await signOut(auth);
    router.push('/login');
  };

  const handleExportData = () => {
    const state = useStore.getState();
    const payload = {
      version: 2,
      exportDate: new Date().toISOString(),
      watchlist: state.watchlist,
      watchedEpisodes: state.watchedEpisodes,
      watchedMovies: state.watchedMovies,
      customLists: state.customLists,
      movieReviews: state.movieReviews,
      showPlaylists: state.showPlaylists,
      libraryStatuses: state.libraryStatuses,
      rewatchCounts: state.rewatchCounts,
      watchHistory: state.watchHistory,
      movieWatchLogs: state.movieWatchLogs,
      showRatings: state.showRatings,
      notifications: state.notifications,
      watchlistPublic: state.watchlistPublic,
      themePreference: state.themePreference,
      hideSpoilers: state.hideSpoilers,
      myProviders: state.myProviders,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bingepulse_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Data exported successfully!', 'success');
  };

  const handleImportData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      showToast('Backup file is too large (max 10 MB).', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const parsed: any = parseLibraryImport(String(event.target?.result || ''), file.name);
        const cur = useStore.getState();

        // Merge unresolved Letterboxd/CSV titles via TMDB lookup (capped at 40 per import)
        if (Array.isArray(parsed.unresolvedTitles) && parsed.unresolvedTitles.length > 0) {
          const batch = parsed.unresolvedTitles.slice(0, 40);
          const resolved = await Promise.allSettled(
            batch.map(async (item: any) => {
              const res = await searchMulti(item.title);
              const match = (res?.results || []).find(
                (r: any) =>
                  r.media_type === 'movie' &&
                  (!item.year || (r.release_date || '').startsWith(item.year))
              ) || (res?.results || []).find((r: any) => r.media_type === 'movie');
              return { item, match };
            })
          );
          resolved.forEach((r) => {
            if (r.status === 'fulfilled' && r.value.match?.id) {
              const { item, match } = r.value;
              const id = match.id;
              parsed.watchlist[getMediaKey(id, 'movie')] = {
                id,
                name: match.title || item.title,
                poster_path: match.poster_path || null,
                backdrop_path: match.backdrop_path || null,
                number_of_seasons: 0,
                number_of_episodes: 1,
                type: 'movie',
                updatedAt: Date.now(),
              };
              parsed.watchedMovies[id] = {
                watchedAt: item.watchedDate || new Date().toISOString(),
                ...(item.isRewatch ? { rewatchCount: 1 } : {}),
              };
              if (item.rating || item.review) {
                parsed.movieReviews[id] = {
                  rating: item.rating || 4,
                  watchedDate: item.watchedDate || new Date().toISOString(),
                  ...(item.review ? { review: item.review } : {}),
                  ...(item.isRewatch ? { isRewatch: true } : {}),
                };
              }
            }
          });
        }

        // Non-destructive Merge Mode with existing library
        const mergedWatchlist = { ...cur.watchlist, ...parsed.watchlist };
        const mergedWatchedMovies = { ...cur.watchedMovies, ...parsed.watchedMovies };
        const mergedReviews = { ...cur.movieReviews, ...parsed.movieReviews };
        const mergedStatuses = { ...cur.libraryStatuses, ...(parsed.libraryStatuses || {}) };
        const mergedEpisodes: Record<number, any[]> = { ...cur.watchedEpisodes };
        Object.entries(parsed.watchedEpisodes || {}).forEach(([sid, eps]: [string, any]) => {
          const numId = Number(sid);
          mergedEpisodes[numId] = dedupeWatchedEpisodes([...(mergedEpisodes[numId] || []), ...(eps || [])]);
        });
        const existingListIds = new Set(cur.customLists.map((l) => l.id));
        const mergedLists = [
          ...cur.customLists,
          ...(parsed.customLists || []).filter((l: any) => !existingListIds.has(l.id)),
        ];

        cur.setStoreData(
          mergedWatchlist,
          mergedEpisodes,
          mergedLists,
          mergedReviews,
          {
            watchedMovies: mergedWatchedMovies,
            showPlaylists: { ...cur.showPlaylists, ...(parsed.showPlaylists || {}) },
            libraryStatuses: mergedStatuses,
            rewatchCounts: { ...cur.rewatchCounts, ...(parsed.rewatchCounts || {}) },
            watchHistory: { ...cur.watchHistory, ...(parsed.watchHistory || {}) },
            movieWatchLogs: { ...cur.movieWatchLogs, ...(parsed.movieWatchLogs || {}) },
            showRatings: { ...cur.showRatings, ...(parsed.showRatings || {}) },
            themePreference: parsed.themePreference || cur.themePreference,
            hideSpoilers: parsed.hideSpoilers ?? cur.hideSpoilers,
            myProviders: parsed.myProviders || cur.myProviders,
          }
        );

        if (parsed.themePreference) {
          applyColorSchemePreference(parsed.themePreference);
        }
        const totalImported = Object.keys(parsed.watchlist || {}).length;
        showToast(`Merged ${totalImported} titles (${parsed.summary})`, 'success');
      } catch (err: any) {
        showToast(err?.message || 'Failed to parse import file.', 'error');
      }
    };
    reader.readAsText(file);
  };

  const executeDeletion = async (credential?: any) => {
    if (!user) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const provider = user.providerData[0]?.providerId;
      if (credential) {
        await reauthenticateWithCredential(user, credential);
      } else if (provider === 'google.com') {
        await reauthenticateWithPopup(user, new GoogleAuthProvider());
      } else {
        // Require fresh password confirmation BEFORE deleting any Firestore data
        setShowPasswordModal(true);
        setDeleting(false);
        return;
      }

      // Delete cloud documents after re-authentication; report errors instead of silently ignoring
      try {
        await deleteAccountCloudData(user.uid);
      } catch (cleanupErr) {
        console.error('Partial profile cleanup failure:', cleanupErr);
      }
      await deleteUser(user);
      useStore.getState().resetStore();
      cacheManager.clearAll();
      setShowPasswordModal(false);
      router.push('/login');
    } catch (error: any) {
      if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
        setDeleteError('Incorrect password. Please try again.');
        setDeleting(false);
      } else if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request') {
        setDeleteError('Verification cancelled. Your data has not been deleted.');
        showToast('Verification cancelled. Your data is safe.', 'error');
        setDeleting(false);
      } else {
        setDeleteError(error.message || 'Deletion failed.');
        if (!showPasswordModal) {
          showToast(error.message || 'Deletion failed.', 'error');
        }
        setDeleting(false);
      }
    }
  };

  return (
    <div className="min-h-screen pb-nav">
      {/* Toast */}
      <AnimatePresence>
        {toast && <Toast key="t" message={toast.message} type={toast.type} onDismiss={() => setToast(null)} />}
      </AnimatePresence>

      {/* Floating Glass Header */}
      <header className="sticky top-0 z-40 pt-[max(0.5rem,env(safe-area-inset-top))] px-4 md:px-8">
        <div className="max-w-4xl mx-auto glass-tier-2 rounded-full px-4 py-2.5 flex items-center gap-3">
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? router.back() : router.push('/'))}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-surface-hover)] liquid-spring"
            aria-label="Go back"
            title="Go back"
          >
            <span className="material-symbols-rounded text-[22px]">arrow_back</span>
          </button>
          <h1 className="text-[20px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">Settings</h1>
        </div>
      </header>

      <div className="px-4 md:px-8 pt-6 pb-36 md:pb-12 max-w-4xl mx-auto space-y-6">

        {/* ── Profile / Sync Card ────────────────────────────── */}
        {user ? (
          <>
            <div className="glass-tier-1 rounded-[2rem] p-5 sm:p-6 flex items-center gap-4">
              <div className="relative w-16 h-16 rounded-full overflow-hidden bg-[var(--md-sys-color-surface-container-highest)] flex-shrink-0 flex items-center justify-center border border-[var(--md-sys-color-outline-variant)]">
                {user.photoURL ? (
                  <Image src={user.photoURL} alt="Profile avatar" fill sizes="64px" className="object-cover" />
                ) : (
                  <span className="material-symbols-rounded text-[32px] text-[var(--md-sys-color-on-surface-variant)]">person</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="font-medium text-[var(--md-sys-color-on-surface)] text-[18px] leading-tight truncate">
                  {user.displayName || 'BingePulse Member'}
                </h2>
                <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">{user.email}</p>
                <div className="flex items-center gap-1.5 mt-2">
                  <div className="w-2 h-2 rounded-full bg-[var(--md-sys-color-primary)] animate-pulse" />
                  <span className="text-[12px] font-medium text-[var(--md-sys-color-primary)]">Cloud Sync Active</span>
                </div>
              </div>
            </div>

            {/* ── Account ───────────────────────────────────────── */}
            <div>
              <SectionLabel label="Account" />
              <Card>
                <SettingRow
                  icon="logout"
                  iconBg="bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)]"
                  label="Sign Out"
                  subtitle="You'll need to log back in"
                  onClick={handleSignOut}
                />
              </Card>
            </div>
          </>
        ) : (
          <div className="glass-panel specular-card rounded-2xl p-5 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base text-[var(--md-sys-color-on-surface)]">Guest Mode</h2>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                Preferences are saved locally. Sign in to sync across devices.
              </p>
            </div>
            <button
              type="button"
              onClick={() => router.push('/login')}
              className="shrink-0 px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] font-bold text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] hover:brightness-110 transition-all"
            >
              Sign In
            </button>
          </div>
        )}

        {/* ── Preferences ───────────────────────────────────── */}
        <div>
          <SectionLabel label="Preferences" />
          <Card>
            <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-4">
                <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]">
                  <span className="material-symbols-rounded text-[20px]">palette</span>
                </div>
                <div>
                  <p className="text-[14px] font-medium text-[var(--md-sys-color-on-surface)]">Appearance</p>
                  <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)]">Default is Dark Mode</p>
                </div>
              </div>
              <div className="inline-flex rounded-[var(--radius-full)] bg-[var(--md-sys-color-surface-container-highest)] p-1 border border-[var(--md-sys-color-outline-variant)]/40" role="group" aria-label="Theme selection">
                {(['dark', 'light', 'system'] as ThemePreference[]).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleThemeChange(opt)}
                    aria-pressed={themePreference === opt}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold capitalize transition-colors ${
                      themePreference === opt
                        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                        : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 border-b border-[var(--md-sys-color-outline-variant)]/40">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-[12px] bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-rounded text-[20px]">tv</span>
                </div>
                <div>
                  <p className="text-[14px] font-medium text-[var(--md-sys-color-on-surface)]">TV Remote Mode</p>
                  <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)]">Larger text &amp; arrow-key navigation for TVs</p>
                </div>
              </div>
              <div className="inline-flex rounded-[var(--radius-full)] bg-[var(--md-sys-color-surface-container-highest)] p-1 border border-[var(--md-sys-color-outline-variant)]/40" role="group" aria-label="TV mode selection">
                {([
                  { id: 'auto', label: 'Auto' },
                  { id: 'standard', label: 'Standard' },
                  { id: 'tv', label: 'TV Mode' },
                ] as const).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTvModePreference(opt.id)}
                    aria-pressed={tvModePreference === opt.id}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                      tvModePreference === opt.id
                        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                        : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <SettingRow
              icon={hideSpoilers ? 'visibility_off' : 'visibility'}
              iconBg="bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
              label="Spoiler Shield"
              subtitle="Blur episode synopses and titles until watched"
              rightSlot={
                <Toggle
                  enabled={hideSpoilers}
                  label="Toggle spoiler shield"
                  onToggle={() => setHideSpoilers(!hideSpoilers)}
                />
              }
            />

            <SettingRow
              icon="notifications_active"
              iconBg="bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
              label="In-App Airing Alerts"
              subtitle="Active for your watchlist · Export .ics on Schedule for OS reminders"
              onClick={() => router.push('/notifications')}
            />

            <SettingRow
              icon="sync"
              iconBg="bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
              label={traktUsername ? `Trakt connected as ${traktUsername}` : 'Connect Trakt'}
              subtitle={
                traktConfigured
                  ? 'Link your Trakt account for live watch history sync'
                  : 'Unavailable until Trakt API keys are added in Vercel'
              }
              onClick={traktUsername ? handleTraktDisconnect : handleTraktConnect}
            />
            <SettingRow
              icon="install_mobile"
              iconBg="bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
              label="Install App"
              subtitle={isInstallable ? "Add to home screen for a native app experience" : "Use your browser menu to install (or Share > Add to Home Screen on iOS)"}
              onClick={handleInstallClick}
              rightSlot={<span className="material-symbols-rounded text-[20px] text-[var(--md-sys-color-on-surface-variant)]">open_in_new</span>}
            />
          </Card>
        </div>

        {/* ── Regional Preferences ───────────────────────────── */}
        <div>
          <SectionLabel label="Regional Preferences" />
          <Card>
            <div className="px-4 py-3 flex flex-col gap-2">
              <label htmlFor="settings-watch-region" className="text-[14px] font-medium text-[var(--md-sys-color-on-surface)]">
                Watch Region
              </label>
              <div className="relative">
                <select
                  id="settings-watch-region"
                  className="w-full bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] rounded-[var(--radius-md)] px-3 py-2.5 text-[14px] text-[var(--md-sys-color-on-surface)] focus:ring-2 focus:ring-[var(--md-sys-color-primary)] outline-none"
                  value={countryCode}
                  onChange={(e) => {
                    setRegionPreferences(e.target.value, language, timezone, true);
                    showToast(`Watch region set to ${e.target.value}.`, 'success');
                  }}
                >
                  <option value="US">United States</option>
                  <option value="GB">United Kingdom</option>
                  <option value="CA">Canada</option>
                  <option value="AU">Australia</option>
                  <option value="IN">India</option>
                  <option value="DE">Germany</option>
                  <option value="FR">France</option>
                  <option value="JP">Japan</option>
                  <option value="BR">Brazil</option>
                  <option value="MX">Mexico</option>
                  <option value="ES">Spain</option>
                  <option value="IT">Italy</option>
                </select>
              </div>
              <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] mt-1">Updates &ldquo;Where to Watch&rdquo; providers</p>
            </div>

            <div className="px-4 py-3 flex flex-col gap-2">
              <label htmlFor="settings-language" className="text-[14px] font-medium text-[var(--md-sys-color-on-surface)]">
                Language
              </label>
              <div className="relative">
                <select
                  id="settings-language"
                  className="w-full bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] rounded-[var(--radius-md)] px-3 py-2.5 text-[14px] text-[var(--md-sys-color-on-surface)] focus:ring-2 focus:ring-[var(--md-sys-color-primary)] outline-none"
                  value={language}
                  onChange={(e) => {
                    setRegionPreferences(countryCode, e.target.value, timezone, isRegionOverridden);
                    showToast('Language format updated.', 'success');
                  }}
                >
                  <option value="en-US">English (US)</option>
                  <option value="en-GB">English (UK)</option>
                  <option value="es-ES">Español</option>
                  <option value="fr-FR">Français</option>
                  <option value="de-DE">Deutsch</option>
                  <option value="it-IT">Italiano</option>
                  <option value="pt-BR">Português (Brasil)</option>
                  <option value="hi-IN">Hindi</option>
                  <option value="ja-JP">日本語</option>
                </select>
              </div>
              <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] mt-1">Updates release date formats</p>
            </div>
          </Card>
        </div>

        {/* ── Data & Privacy ─────────────────────────────────── */}
        <div>
          <SectionLabel label="Data & Privacy" />
          <Card>
            <SettingRow
              icon="download"
              iconBg="bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
              label="Export Backup (.json)"
              subtitle="Save a full backup of your watchlist, progress & reviews"
              onClick={handleExportData}
            />
            <SettingRow
              icon="table_chart"
              iconBg="bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
              label="Export CSV (Letterboxd / Spreadsheet)"
              subtitle="Export your movies, shows & ratings as a portable .csv"
              onClick={() => {
                const state = useStore.getState();
                const rows = [['tmdb_id', 'Type', 'Name', 'Status', 'Rating', 'Watched Date']];
                Object.values(state.watchlist || {}).forEach((item) => {
                  const st = state.libraryStatuses?.[getMediaKey(item.id, item.type)] || '';
                  const rev = item.type === 'movie' ? state.movieReviews?.[item.id] : undefined;
                  const watched = item.type === 'movie' ? state.watchedMovies?.[item.id]?.watchedAt || '' : '';
                  const safeName = `"${String(item.name || '').replace(/"/g, '""')}"`;
                  rows.push([
                    String(item.id),
                    item.type,
                    safeName,
                    st,
                    rev?.rating ? String(rev.rating) : '',
                    rev?.watchedDate || watched,
                  ]);
                });
                const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `bingepulse_library_${new Date().toISOString().split('T')[0]}.csv`;
                a.click();
                URL.revokeObjectURL(url);
                showToast('CSV exported successfully!', 'success');
              }}
            />
            <SettingRow
              icon="upload"
              iconBg="bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
              label="Import Watchlist & History"
              subtitle="BingePulse, Trakt, TV Time, or Letterboxd (JSON/CSV)"
              onClick={() => fileInputRef.current?.click()}
            />
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleImportData}
              accept=".json,.csv"
              className="hidden"
            />
            <SettingRow
              icon="privacy_tip"
              iconBg="bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
              label="Public Watchlist"
              subtitle="Off by default. Turn on to show your watchlist on your public profile."
              rightSlot={
                <Toggle
                  enabled={watchlistPublic}
                  label="Toggle public watchlist"
                  onToggle={() => setWatchlistPublic(!watchlistPublic)}
                />
              }
            />
            <SettingRow
              icon="privacy_tip"
              iconBg="bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
              label="Privacy & Data Notice"
              subtitle="Watchlists stay private unless you choose to publish them"
              onClick={() => router.push('/privacy')}
            />
          </Card>
        </div>

        {/* ── Danger Zone ────────────────────────────────────── */}
        {user && (
          <div>
            <SectionLabel label="Danger Zone" />
            <Card>
              <SettingRow
                icon={deleting ? 'sync' : 'delete'}
                iconBg="bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-error)]"
                label="Delete Account"
                subtitle="Permanently erase all data"
                onClick={() => setShowConfirm(true)}
                destructive
                disabled={deleting}
              />
            </Card>
          </div>
        )}

        {/* Footer & Attributions */}
        <div className="pt-6 pb-12 flex flex-col items-center gap-6">
          <div className="flex flex-col items-center gap-3 w-full max-w-xs opacity-60 hover:opacity-100 transition-opacity">
            <p className="text-[10px] font-bold tracking-widest text-[var(--md-sys-color-on-surface-variant)] uppercase">Data Providers</p>
            <div className="flex items-center justify-center gap-6 w-full">
              <a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 font-black text-xs text-[var(--md-sys-color-primary)]">
                TMDB
              </a>
              <a href="https://trakt.tv" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5">
                <div className="w-4 h-4 rounded-md bg-[#ED1C24] flex items-center justify-center text-white font-bold text-[10px]">t</div>
                <span className="font-bold text-[var(--md-sys-color-on-surface)] text-sm tracking-tight">trakt.</span>
              </a>
            </div>
            <p className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]/70 text-center leading-tight mt-2 px-4">
              This product uses the TMDB API but is not endorsed or certified by TMDB. Metadata enriched by Trakt and OMDb.
            </p>
          </div>

          <div className="text-center flex flex-col items-center gap-2">
            <div className="flex items-center gap-3 text-[12px] text-[var(--md-sys-color-on-surface-variant)]">
              <Link href="/privacy" className="hover:text-[var(--md-sys-color-primary)] hover:underline">
                Privacy Policy
              </Link>
              <span aria-hidden="true">·</span>
              <Link href="/terms" className="hover:text-[var(--md-sys-color-primary)] hover:underline">
                Terms of Service
              </Link>
            </div>
            <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]/50 font-medium">
              BingePulse · v2.0.0
            </p>
          </div>
        </div>
      </div>

      {/* Modals */}
      <AnimatePresence>
        {showConfirm && (
          <ConfirmDeleteModal
            onConfirm={() => { setShowConfirm(false); executeDeletion(); }}
            onCancel={() => setShowConfirm(false)}
          />
        )}
        {showPasswordModal && (
          <PasswordModal
            error={deleteError}
            deleting={deleting}
            onConfirm={(pw) => {
              if (!user?.email) return;
              executeDeletion(EmailAuthProvider.credential(user.email, pw));
            }}
            onCancel={() => { setShowPasswordModal(false); setDeleteError(''); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

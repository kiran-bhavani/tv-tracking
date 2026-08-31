"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useStore } from '@/store/useStore';
import { auth, messaging, db } from '@/lib/firebase';
import {
  signOut, deleteUser, reauthenticateWithPopup,
  GoogleAuthProvider, EmailAuthProvider, reauthenticateWithCredential
} from 'firebase/auth';
import { getToken } from 'firebase/messaging';
import { doc, deleteDoc, setDoc } from 'firebase/firestore';
import { motion, AnimatePresence } from 'framer-motion';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import TopNav from '@/components/TopNav';

// ── Toast ─────────────────────────────────────────────────────────────────────
function Toast({ message, type, onDismiss }: { message: string; type: 'success' | 'error'; onDismiss: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 4000);
    return () => clearTimeout(t);
  }, [onDismiss]);
  return (
    <motion.div
      initial={{ opacity: 0, y: -20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -20, scale: 0.95 }}
      className={`fixed top-4 left-4 right-4 z-[100] flex items-center gap-3 p-4 rounded-[var(--radius-lg)] shadow-sm border ${
        type === 'success'
          ? 'bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)]/20 text-[var(--md-sys-color-on-primary-container)]'
          : 'bg-[var(--md-sys-color-error-container)] border-[var(--md-sys-color-error)]/20 text-[var(--md-sys-color-on-error-container)]'
      }`}
    >
      <span className="material-symbols-rounded text-[20px] flex-shrink-0">
        {type === 'success' ? 'check_circle' : 'error'}
      </span>
      <p className="text-[14px] font-medium flex-1">{message}</p>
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
  icon, iconBg, label, subtitle, onClick, rightSlot, destructive = false, disabled = false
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
  return (
    <div
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onClick={!disabled ? onClick : undefined}
      onKeyDown={isClickable ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick?.(); } } : undefined}
      className={`w-full flex items-center gap-4 px-4 py-3.5 transition-colors text-left group select-none
        ${isClickable ? (destructive ? 'hover:bg-[var(--md-sys-color-error-container)] active:opacity-80 cursor-pointer' : 'hover:bg-[var(--md-sys-color-surface-container-high)] active:opacity-80 cursor-pointer') : 'cursor-default'}
        ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
      `}
    >
      <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${iconBg}`}>
        <span className="material-symbols-rounded text-[20px] text-inherit">{icon}</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className={`text-[14px] font-medium leading-tight ${destructive ? 'text-[var(--md-sys-color-error)]' : 'text-[var(--md-sys-color-on-surface)]'}`}>
          {label}
        </p>
        {subtitle && (
          <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 truncate">{subtitle}</p>
        )}
      </div>
      {rightSlot ?? (isClickable && !destructive && (
        <span className="material-symbols-rounded text-[20px] text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-on-surface)] transition-colors flex-shrink-0">
          chevron_right
        </span>
      ))}
    </div>
  );
}

// ── Card Container ─────────────────────────────────────────────────────────────
function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/50 rounded-[var(--radius-lg)] overflow-hidden divide-y divide-[var(--md-sys-color-outline-variant)]/30 shadow-sm">
      {children}
    </div>
  );
}

// ── Toggle ─────────────────────────────────────────────────────────────────────
function Toggle({ enabled, loading, onToggle }: { enabled: boolean; loading?: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      disabled={enabled || loading}
      aria-label={enabled ? 'Enabled' : 'Enable'}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0
        ${enabled ? 'bg-[var(--md-sys-color-primary)]' : 'bg-[var(--md-sys-color-surface-container-highest)] border border-[var(--md-sys-color-outline)]'}`}
    >
      {loading
        ? <span className="material-symbols-rounded w-3 h-3 animate-spin text-[var(--md-sys-color-on-surface)] mx-auto text-[12px]">sync</span>
        : <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform
            ${enabled ? 'translate-x-6' : 'translate-x-1'}`}
          />
      }
    </button>
  );
}

// ── Delete / Reauth Modals ─────────────────────────────────────────────────────
function ConfirmDeleteModal({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center px-4 pb-6 sm:pb-0">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onCancel} />
      <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
        className="relative w-full max-w-sm bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] rounded-[var(--radius-xl)] p-6 shadow-sm">
        <div className="w-14 h-14 rounded-full bg-[var(--md-sys-color-error-container)] flex items-center justify-center mb-4 mx-auto">
          <span className="material-symbols-rounded text-[28px] text-[var(--md-sys-color-error)]">delete</span>
        </div>
        <h3 className="text-xl font-medium text-center mb-2 text-[var(--md-sys-color-on-surface)]">Delete Account?</h3>
        <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] text-center mb-6 leading-relaxed">
          This cannot be undone. Your watchlist, episodes, and lists will be permanently erased.
        </p>
        <div className="flex gap-3">
          <button onClick={onCancel} className="flex-1 py-3 bg-[var(--md-sys-color-surface-container-highest)] font-bold rounded-xl text-sm hover:bg-[var(--md-sys-color-surface-container-highest)]/80 transition-colors">
            Cancel
          </button>
          <button onClick={onConfirm} className="flex-1 py-3 bg-red-500 text-[var(--md-sys-color-on-surface)] font-bold rounded-xl text-sm hover:bg-red-600 transition-colors">
            Delete
          </button>
        </div>
      </motion.div>
    </div>
  );
}

function PasswordModal({ error, deleting, onConfirm, onCancel }: {
  error: string; deleting: boolean;
  onConfirm: (pw: string) => void; onCancel: () => void;
}) {
  const [pw, setPw] = useState('');
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center px-4 pb-6 sm:pb-0">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onCancel} />
      <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
        className="relative w-full max-w-sm bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/50 rounded-[var(--radius-xl)] p-6 shadow-sm">
        <div className="w-14 h-14 rounded-[var(--radius-lg)] bg-[var(--md-sys-color-error-container)] flex items-center justify-center mb-4 mx-auto">
          <span className="material-symbols-rounded text-[28px] text-[var(--md-sys-color-error)]">key</span>
        </div>
        <h3 className="text-[18px] font-medium text-[var(--md-sys-color-on-surface)] text-center mb-1">Verify Identity</h3>
        <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] text-center mb-5">Enter your password to confirm deletion.</p>
        <input
          type="password" value={pw} onChange={e => setPw(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && onConfirm(pw)}
          placeholder="Your password"
          className="w-full bg-[var(--md-sys-color-surface-container-highest)] border border-[var(--md-sys-color-outline-variant)]/50 rounded-[var(--radius-lg)] px-4 py-3 text-[14px] text-[var(--md-sys-color-on-surface)] placeholder-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:border-[var(--md-sys-color-error)] transition-colors mb-2"
          autoFocus
        />
        {error && <p className="text-[12px] text-[var(--md-sys-color-error)] font-medium mb-4 text-center">{error}</p>}
        <div className="flex gap-3 mt-3">
          <button onClick={onCancel} className="flex-1 py-3 bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] font-medium rounded-[var(--radius-full)] text-[14px] hover:opacity-90 transition-colors">
            Cancel
          </button>
          <button onClick={() => onConfirm(pw)} disabled={!pw || deleting}
            className="flex-1 py-3 bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)] font-medium rounded-[var(--radius-full)] text-[14px] flex items-center justify-center disabled:opacity-50 transition-colors">
            {deleting ? <span className="material-symbols-rounded text-[16px] animate-spin">sync</span> : 'Confirm'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────────
export default function SettingsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { isInstallable, promptInstall } = usePWAInstall();
  const { countryCode, language, timezone, isRegionOverridden, setRegionPreferences } = useStore();

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const showToast = useCallback((message: string, type: 'success' | 'error') => setToast({ message, type }), []);

  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);

  const [deleting, setDeleting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if ('Notification' in window) setPushEnabled(Notification.permission === 'granted');
  }, []);

  const handleEnablePush = async () => {
    if (!user || !messaging) return;
    setPushLoading(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        const token = await getToken(messaging, { vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY });
        if (token) await setDoc(doc(db, 'users', user.uid), { pushToken: token }, { merge: true });
        setPushEnabled(true);
        showToast('Push notifications enabled!', 'success');
      } else {
        showToast('Permission denied. Enable in browser settings.', 'error');
      }
    } catch {
      showToast('Failed to enable notifications.', 'error');
    } finally {
      setPushLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    router.push('/login');
  };

  const handleExportData = () => {
    const { watchlist, watchedEpisodes, customLists, movieReviews } = useStore.getState();
    const blob = new Blob([JSON.stringify({ watchlist, watchedEpisodes, customLists, movieReviews, exportDate: new Date().toISOString() }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tvtime_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Data exported successfully!', 'success');
  };

  const handleImportData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (json && (json.watchlist || json.watchedEpisodes)) {
          useStore.getState().setStoreData(
            json.watchlist || {},
            json.watchedEpisodes || {},
            json.customLists || [],
            json.movieReviews || {}
          );
          showToast('Watchlist & history imported successfully!', 'success');
        } else {
          showToast('Invalid backup file structure.', 'error');
        }
      } catch {
        showToast('Failed to parse import file.', 'error');
      }
    };
    reader.readAsText(file);
  };

  const executeDeletion = async (credential?: any) => {
    if (!user) return;
    setDeleting(true);
    setDeleteError('');
    try {
      if (credential) await reauthenticateWithCredential(user, credential);
      await deleteDoc(doc(db, 'users', user.uid));
      await deleteUser(user);
      useStore.getState().setStoreData({}, {}, []);
      router.push('/login');
    } catch (error: any) {
      if (error.code === 'auth/requires-recent-login') {
        const provider = user.providerData[0]?.providerId;
        if (provider === 'google.com') {
          try {
            await reauthenticateWithPopup(user, new GoogleAuthProvider());
            await executeDeletion();
          } catch {
            setDeleteError('Google re-auth failed. Log out and log back in.');
            setDeleting(false);
          }
        } else {
          setShowPasswordModal(true);
          setDeleting(false);
        }
      } else {
        setDeleteError(error.message || 'Deletion failed.');
        setDeleting(false);
      }
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-[var(--md-sys-color-background)] flex items-center justify-center">
        <div className="text-center p-8">
          <div className="w-16 h-16 rounded-[var(--radius-xl)] bg-[var(--md-sys-color-surface-container)] flex items-center justify-center mb-4 mx-auto border border-[var(--md-sys-color-outline-variant)]">
            <span className="material-symbols-rounded text-[32px] text-[var(--md-sys-color-on-surface-variant)]">settings</span>
          </div>
          <p className="text-[var(--md-sys-color-on-surface-variant)] mb-5 text-[14px]">Sign in to access settings.</p>
          <button onClick={() => router.push('/login')}
            className="px-8 py-3 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] rounded-[var(--radius-full)] font-medium text-[14px] hover:opacity-90 transition-opacity">
            Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-32">
      {/* Ambient glow */}
      <div className="pointer-events-none fixed top-0 right-0 w-64 h-64 rounded-full bg-[var(--md-sys-color-primary)]/5 blur-[80px] -mr-20 -mt-20" />

      {/* Toast */}
      <AnimatePresence>
        {toast && <Toast key="t" message={toast.message} type={toast.type} onDismiss={() => setToast(null)} />}
      </AnimatePresence>

      {/* Header */}
      <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-xl border-b border-[var(--md-sys-color-outline-variant)] px-4 py-3 flex items-center gap-3">
        <button 
          onClick={() => router.back()}
          className="w-12 h-12 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-all active:scale-95"
          aria-label="Go back"
          title="Go back"
        >
          <span className="material-symbols-rounded text-[24px]">arrow_back</span>
        </button>
        <h1 className="text-[22px] font-medium tracking-tight text-[var(--md-sys-color-on-surface)]">Settings</h1>
      </header>

      <div className="px-4 pt-4 max-w-lg mx-auto space-y-6">

        {/* ── Profile Card ──────────────────────────────────── */}
        <div className="bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/50 rounded-[var(--radius-2xl)] p-5 flex items-center gap-4 shadow-sm">
          <div className="w-16 h-16 rounded-full overflow-hidden bg-[var(--md-sys-color-surface-container-highest)] flex-shrink-0 flex items-center justify-center border border-[var(--md-sys-color-outline-variant)]">
            {user.photoURL
              ? <img src={user.photoURL} alt="Avatar" className="w-full h-full object-cover" />
              : <span className="material-symbols-rounded text-[32px] text-[var(--md-sys-color-on-surface-variant)]">person</span>
            }
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="font-medium text-[var(--md-sys-color-on-surface)] text-[18px] leading-tight truncate">{user.displayName || 'TV Fanatic'}</h2>
            <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">{user.email}</p>
            <div className="flex items-center gap-1.5 mt-2">
              <div className="w-2 h-2 rounded-full bg-[var(--md-sys-color-primary)] animate-pulse" />
              <span className="text-[12px] font-medium text-[var(--md-sys-color-primary)]">Active</span>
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

        {/* ── Preferences ───────────────────────────────────── */}
        <div>
          <SectionLabel label="Preferences" />
          <Card>
            <SettingRow
              icon={pushEnabled ? "notifications_active" : "notifications_off"}
              iconBg="bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
              label="Push Notifications"
              subtitle={pushEnabled ? "You'll get episode alerts" : 'Get notified about new episodes'}
              rightSlot={<Toggle enabled={pushEnabled} loading={pushLoading} onToggle={handleEnablePush} />}
            />
            <SettingRow
              icon="dark_mode"
              iconBg="bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
              label="Dark Mode"
              subtitle="Always on — it's the only way"
              rightSlot={
                <span className="text-[10px] font-bold text-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)] px-2 py-1 rounded-full uppercase tracking-wider">On</span>
              }
            />
            <SettingRow
              icon="install_mobile"
              iconBg="bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
              label="Install App"
              subtitle={isInstallable ? "Add to home screen for native experience" : "Tap Share > Add to Home Screen on iOS"}
              onClick={promptInstall}
              rightSlot={<span className="material-symbols-rounded text-[20px] text-[var(--md-sys-color-on-surface-variant)]">open_in_new</span>}
            />
          </Card>
        </div>

        {/* ── Regional Preferences ───────────────────────────── */}
        <div>
          <SectionLabel label="Regional Preferences" />
          <Card>
            <div className="px-4 py-3 flex flex-col gap-2">
              <label className="text-[14px] font-medium text-[var(--md-sys-color-on-surface)]">Watch Region</label>
              <div className="relative">
                <select 
                  className="w-full bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] rounded-[var(--radius-md)] px-3 py-2.5 text-[14px] text-[var(--md-sys-color-on-surface)] focus:ring-2 focus:ring-[var(--md-sys-color-primary)] outline-none appearance-none"
                  value={countryCode}
                  onChange={(e) => {
                    setRegionPreferences(e.target.value, language, timezone, true);
                    window.location.reload();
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
                <span className="material-symbols-rounded absolute right-3 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)] pointer-events-none">expand_more</span>
              </div>
              <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] mt-1">Updates "Where to Watch" providers</p>
            </div>
            
            <div className="px-4 py-3 flex flex-col gap-2">
              <label className="text-[14px] font-medium text-[var(--md-sys-color-on-surface)]">Language</label>
              <div className="relative">
                <select 
                  className="w-full bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] rounded-[var(--radius-md)] px-3 py-2.5 text-[14px] text-[var(--md-sys-color-on-surface)] focus:ring-2 focus:ring-[var(--md-sys-color-primary)] outline-none appearance-none"
                  value={language}
                  onChange={(e) => {
                    setRegionPreferences(countryCode, e.target.value, timezone, isRegionOverridden);
                    window.location.reload();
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
                <span className="material-symbols-rounded absolute right-3 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)] pointer-events-none">expand_more</span>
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
              label="Export My Data"
              subtitle="Download watchlist as JSON"
              onClick={handleExportData}
            />
            <SettingRow
              icon="upload"
              iconBg="bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
              label="Import Watchlist & History"
              subtitle="Restore from JSON backup file"
              onClick={() => fileInputRef.current?.click()}
            />
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleImportData}
              accept=".json"
              className="hidden"
            />
            <SettingRow
              icon="privacy_tip"
              iconBg="bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]"
              label="Privacy Policy"
              subtitle="How we handle your data"
              onClick={() => window.open('https://www.freeprivacypolicy.com/live/tv-time-tracker', '_blank', 'noopener noreferrer')}
              rightSlot={<span className="material-symbols-rounded text-[20px] text-[var(--md-sys-color-on-surface-variant)]">open_in_new</span>}
            />
          </Card>
        </div>

        {/* ── Danger Zone ────────────────────────────────────── */}
        <div>
          <SectionLabel label="Danger Zone" />
          <Card>
            <SettingRow
              icon={deleting ? "sync" : "delete"}
              iconBg="bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-error)]"
              label="Delete Account"
              subtitle="Permanently erase all data"
              onClick={() => setShowConfirm(true)}
              destructive
              disabled={deleting}
            />
          </Card>
        </div>

        {/* Footer & Attributions */}
        <div className="pt-6 pb-12 flex flex-col items-center gap-6">
          <div className="flex flex-col items-center gap-3 w-full max-w-xs opacity-60 hover:opacity-100 transition-opacity">
            <p className="text-[10px] font-bold tracking-widest text-[var(--md-sys-color-on-surface-variant)] uppercase">Data Providers</p>
            <div className="flex items-center justify-center gap-6 w-full">
              {/* TMDB Attribution */}
              <a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer" className="flex flex-col items-center">
                <img src="https://www.themoviedb.org/assets/2/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg" alt="TMDB" className="h-3.5 opacity-80" />
              </a>
              {/* Trakt Attribution */}
              <a href="https://trakt.tv" target="_blank" rel="noopener noreferrer" className="flex flex-col items-center">
                {/* Fallback to text if the image is missing, but setup for the official dark mode logo */}
                <div className="flex items-center gap-1.5">
                  <div className="w-4 h-4 rounded-md bg-[#ED1C24] flex items-center justify-center text-[var(--md-sys-color-on-surface)] font-bold text-[10px]">t</div>
                  <span className="font-bold text-[var(--md-sys-color-on-surface)] text-sm tracking-tight">trakt.</span>
                </div>
              </a>
            </div>
            <p className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]/70 text-center leading-tight mt-2 px-4">
              This product uses the TMDB API but is not endorsed or certified by TMDB. Premium metadata provided by Trakt.tv and OMDb.
            </p>
          </div>

          <div className="text-center">
            <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]/50 font-medium">
              TV Time Tracker · v1.0.0
            </p>
            <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]/30 mt-0.5">
              Made with ❤️ using Next.js & Firebase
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
              setShowPasswordModal(false);
              executeDeletion(EmailAuthProvider.credential(user.email, pw));
            }}
            onCancel={() => { setShowPasswordModal(false); setDeleteError(''); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

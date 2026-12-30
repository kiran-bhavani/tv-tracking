"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { Loader2 } from 'lucide-react';
import BrandMark from '@/components/BrandMark';
import { handleTabListKeyDown } from '@/lib/a11y';

export default function EmailSignInPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);

    try {
      if (mode === 'signin') {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        if (!cred.user.emailVerified) {
          await signOut(auth);
          setError('Please verify your email address. Check your inbox or spam folder.');
          setLoading(false);
          return;
        }
        router.push('/');
      } else {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await sendEmailVerification(cred.user);
        await signOut(auth);
        setInfo('Verification email sent! Please check your inbox and then sign in.');
        setMode('signin');
      }
    } catch (err: any) {
      if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setError('Incorrect email or password.');
      } else if (err.code === 'auth/email-already-in-use') {
        setError('An account with this email already exists. Try signing in.');
      } else {
        setError(err.message || 'Authentication failed');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
      router.push('/');
    } catch (err: any) {
      setError(err.message || 'Failed to sign in with Google');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between px-5 py-6 max-w-md mx-auto">
      {/* Top Navigation Header */}
      <header className="flex items-center gap-3">
        <Link
          href="/login"
          aria-label="Back to welcome screen"
          className="w-10 h-10 rounded-full liquid-glass-pill flex items-center justify-center text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-surface-hover)] liquid-spring"
        >
          <span className="material-symbols-rounded text-[20px]">arrow_back</span>
        </Link>
        <div className="flex items-center gap-2.5">
          <BrandMark size={30} />
          <span className="text-[18px] font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)]">
            BingePulse
          </span>
        </div>
      </header>

      {/* Main Centered Frosted Liquid Glass Card */}
      <div className="my-auto py-6">
        <section className="w-full rounded-[2rem] glass-tier-2 p-6 flex flex-col gap-5 shadow-2xl">
          {/* Segmented Pill Toggle */}
          <div
            className="p-1 rounded-full bg-[var(--bp-input-bg)] liquid-glass-pill grid grid-cols-2 gap-1"
            role="tablist"
            aria-label="Authentication mode"
            onKeyDown={handleTabListKeyDown}
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              tabIndex={mode === 'signin' ? 0 : -1}
              onClick={() => setMode('signin')}
              className={`rounded-full py-2.5 px-4 text-[13px] font-semibold liquid-spring ${
                mode === 'signin'
                  ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              tabIndex={mode === 'signup' ? 0 : -1}
              onClick={() => setMode('signup')}
              className={`rounded-full py-2.5 px-4 text-[13px] font-semibold liquid-spring ${
                mode === 'signup'
                  ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div role="alert" className="bg-[var(--md-sys-color-error-container)]/80 border border-[var(--md-sys-color-error)]/40 text-[var(--md-sys-color-on-error-container)] p-3 rounded-2xl text-[13px] font-medium">
              {error}
            </div>
          )}

          {info && (
            <div role="status" className="bg-[var(--md-sys-color-primary-container)]/20 border border-[var(--md-sys-color-primary-container)]/40 text-[var(--md-sys-color-primary)] p-3 rounded-2xl text-[13px] font-medium">
              {info}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)] px-2" htmlFor="email-auth-input">
                Email
              </label>
              <input
                id="email-auth-input"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@bingepulse.app"
                className="w-full rounded-full bg-[var(--bp-input-bg)] border border-[var(--bp-divider)] px-4 py-3 text-[14px] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/50 focus:outline-none focus:border-[var(--md-sys-color-primary-container)] focus:ring-2 focus:ring-[var(--md-sys-color-primary-container)]/40"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between px-2">
                <label className="text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)]" htmlFor="password-auth-input">
                  Password
                </label>
                {mode === 'signin' && (
                  <Link href="/forgot-password" className="text-[12px] font-semibold text-[var(--md-sys-color-primary)] hover:underline">
                    Forgot password?
                  </Link>
                )}
              </div>
              <div className="relative flex items-center">
                <input
                  id="password-auth-input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-full bg-[var(--bp-input-bg)] border border-[var(--bp-divider)] pl-4 pr-12 py-3 text-[14px] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/50 focus:outline-none focus:border-[var(--md-sys-color-primary-container)] focus:ring-2 focus:ring-[var(--md-sys-color-primary-container)]/40"
                />
                <button
                  type="button"
                  aria-label="Toggle password visibility"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 w-8 h-8 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                >
                  <span className="material-symbols-rounded text-[20px]">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-1 w-full rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] font-semibold text-[14px] py-3.5 px-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_24px_-4px_var(--bp-accent-glow)] hover:brightness-110 liquid-spring flex items-center justify-center"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : mode === 'signin' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-[var(--bp-divider)]" />
            <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">or</span>
            <div className="h-px flex-1 bg-[var(--bp-divider)]" />
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="liquid-glass-pill rounded-full py-2.5 px-4 flex items-center justify-center gap-2.5 text-[14px] font-semibold text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-surface-hover)] liquid-spring"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M22.56 12.25C22.56 11.47 22.49 10.72 22.36 10H12V14.26H17.92C17.66 15.63 16.88 16.81 15.69 17.6V20.36H19.26C21.35 18.44 22.56 15.6 22.56 12.25Z" fill="#4285F4" />
              <path d="M12 23C14.97 23 17.46 22.02 19.26 20.36L15.69 17.6C14.71 18.25 13.46 18.66 12 18.66C9.17001 18.66 6.77001 16.75 5.86001 14.18H2.17001V17.04C3.99001 20.64 7.69001 23 12 23Z" fill="#34A853" />
              <path d="M5.86001 14.18C5.63001 13.51 5.5 12.78 5.5 12.02C5.5 11.26 5.63001 10.53 5.86001 9.86001V7.00001H2.17001C1.41001 8.52001 1 10.22 1 12.02C1 13.82 1.41001 15.52 2.17001 17.04L5.86001 14.18Z" fill="#FBBC05" />
              <path d="M12 5.38C13.62 5.38 15.07 5.94 16.21 7.03L19.34 3.9C17.45 2.14 14.97 1 12 1C7.69 1 3.99 3.36 2.17 6.96L5.86 9.82C6.77 7.25 9.17 5.38 12 5.38Z" fill="#EA4335" />
            </svg>
            <span>Continue with Google</span>
          </button>
        </section>
      </div>

      <footer className="text-center pb-4">
        <Link href="/settings" className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] transition-colors">
          <span>Import from Letterboxd or Trakt</span>
          <span className="material-symbols-rounded text-[15px]">arrow_forward</span>
        </Link>
      </footer>
    </div>
  );
}

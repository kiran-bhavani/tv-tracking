"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  linkWithCredential,
  signOut,
  sendEmailVerification,
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { Loader2 } from 'lucide-react';
import BrandMark from '@/components/BrandMark';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const router = useRouter();

  const [pendingLink, setPendingLink] = useState<{ email: string; pendingCred: any } | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNeedsVerification(false);
    setLoading(true);

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);

      if (pendingLink) {
        if (!userCredential.user.emailVerified || userCredential.user.email?.toLowerCase() !== pendingLink.email.toLowerCase()) {
          await signOut(auth);
          setError('Email mismatch or unverified email during account linking.');
          setLoading(false);
          return;
        }
        try {
          await linkWithCredential(userCredential.user, pendingLink.pendingCred);
        } catch (linkErr: any) {
          setError(`Failed to link accounts: ${linkErr.message}`);
          setLoading(false);
          return;
        }
      }

      if (!userCredential.user.emailVerified) {
        setNeedsVerification(true);
        setError('Please verify your email address. Check your inbox or spam folder for the verification link.');
        await signOut(auth);
        setLoading(false);
        return;
      }

      router.push('/');
    } catch (err: any) {
      if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setError('Incorrect email or password.');
      } else {
        setError(err.message || 'Failed to login');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (resendCooldown > 0 || !email || !password) return;
    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      await sendEmailVerification(cred.user);
      await signOut(auth);
      setError('Verification email sent. Check your inbox or spam folder.');
      setResendCooldown(60);
      const timer = window.setInterval(() => {
        setResendCooldown((value) => {
          if (value <= 1) {
            window.clearInterval(timer);
            return 0;
          }
          return value - 1;
        });
      }, 1000);
    } catch {
      setError('Could not resend the verification email. Try signing in again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      router.push('/');
    } catch (err: any) {
      if (err.code === 'auth/account-exists-with-different-credential') {
        const collisionEmail = err.customData?.email || '';
        const pendingCred = GoogleAuthProvider.credentialFromError(err);

        setEmail(collisionEmail);
        setPendingLink({ email: collisionEmail, pendingCred });
        setError(`An account already exists with ${collisionEmail}. Enter your password to link your Google account.`);
      } else {
        setError(err.message || 'Failed to sign in with Google');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between px-5 py-8 max-w-md mx-auto">
      {/* Top / Hero Section */}
      <header className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl glass-tier-1 flex items-center justify-center">
              <BrandMark size={28} />
            </div>
            <span className="text-[22px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
              BingePulse
            </span>
          </div>

          <Link
            href="/"
            className="px-3.5 py-1.5 rounded-full liquid-glass-pill text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] inline-flex items-center gap-1.5 liquid-spring"
          >
            <span>Guest</span>
            <span className="material-symbols-rounded text-[15px]" aria-hidden="true">arrow_forward</span>
          </Link>
        </div>

        <div>
          <h1 className="text-[32px] font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] leading-tight">
            {pendingLink ? 'Link Accounts' : 'Track every frame.'}
          </h1>
          <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
            Sync your watchlist, episode progress, and diary across every screen.
          </p>
        </div>
      </header>

      {/* Frosted Liquid Glass Auth Card */}
      <section className="glass-tier-2 rounded-[2rem] p-6 flex flex-col gap-5 my-6">
        {!pendingLink && (
          <div className="bg-[var(--bp-input-bg)] p-1 rounded-full grid grid-cols-2 gap-1 border border-[var(--bp-divider)]">
            <span className="rounded-full py-2 px-4 text-[13px] font-semibold bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] text-center shadow-sm">
              Sign In
            </span>
            <Link
              href="/register"
              className="rounded-full py-2 px-4 text-[13px] font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] text-center liquid-spring"
            >
              Create Account
            </Link>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="bg-[var(--md-sys-color-error-container)]/80 border border-[var(--md-sys-color-error)]/40 text-[var(--md-sys-color-on-error-container)] p-3.5 rounded-2xl text-[13px] font-medium"
          >
            {error}
            {needsVerification && (
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={loading || resendCooldown > 0}
                className="mt-2 min-h-11 px-4 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] text-[12px] font-bold disabled:opacity-50"
              >
                {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend verification'}
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleLogin} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="login-email" className="text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)] px-1">
              Email
            </label>
            <input
              id="login-email"
              name="username"
              type="email"
              autoComplete="username"
              spellCheck={false}
              autoCapitalize="none"
              enterKeyHint="next"
              placeholder="alex@bingepulse.app"
              className="w-full rounded-full bg-[var(--bp-input-bg)] border border-[var(--bp-divider)] px-4 py-3 text-[14px] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/50 focus:outline-none focus:border-[var(--md-sys-color-primary-container)] focus:ring-1 focus:ring-[var(--md-sys-color-primary-container)] transition-all disabled:opacity-50"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={!!pendingLink}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between items-center px-1">
              <label htmlFor="login-password" className="text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                Password
              </label>
              {!pendingLink && (
                <Link href="/forgot-password" className="text-[12px] font-semibold text-[var(--md-sys-color-primary)] hover:underline">
                  Forgot password?
                </Link>
              )}
            </div>
            <div className="relative">
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                enterKeyHint="done"
                placeholder="••••••••••••"
                className="w-full rounded-full bg-[var(--bp-input-bg)] border border-[var(--bp-divider)] pl-4 pr-12 py-3 text-[14px] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/50 focus:outline-none focus:border-[var(--md-sys-color-primary-container)] focus:ring-1 focus:ring-[var(--md-sys-color-primary-container)] transition-all"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                aria-label="Toggle password visibility"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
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
            className="w-full rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] font-semibold text-[14px] py-3.5 mt-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_24px_-4px_rgba(56,189,248,0.35)] hover:brightness-110 liquid-spring flex items-center justify-center"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (pendingLink ? 'Verify & Link Account' : 'Sign In')}
          </button>
        </form>

        {!pendingLink && (
          <>
            <div className="flex items-center gap-3 my-0.5">
              <div className="h-px flex-1 bg-[var(--bp-divider)]" />
              <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">or continue with</span>
              <div className="h-px flex-1 bg-[var(--bp-divider)]" />
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full liquid-glass-pill rounded-full py-2.5 px-4 flex items-center justify-center gap-2 text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-surface-hover)] liquid-spring"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M22.56 12.25C22.56 11.47 22.49 10.72 22.36 10H12V14.26H17.92C17.66 15.63 16.88 16.81 15.69 17.6V20.36H19.26C21.35 18.44 22.56 15.6 22.56 12.25Z" fill="#4285F4" />
                <path d="M12 23C14.97 23 17.46 22.02 19.26 20.36L15.69 17.6C14.71 18.25 13.46 18.66 12 18.66C9.17001 18.66 6.77001 16.75 5.86001 14.18H2.17001V17.04C3.99001 20.64 7.69001 23 12 23Z" fill="#34A853" />
                <path d="M5.86001 14.18C5.63001 13.51 5.5 12.78 5.5 12.02C5.5 11.26 5.63001 10.53 5.86001 9.86001V7.00001H2.17001C1.41001 8.52001 1 10.22 1 12.02C1 13.82 1.41001 15.52 2.17001 17.04L5.86001 14.18Z" fill="#FBBC05" />
                <path d="M12 5.38C13.62 5.38 15.07 5.94 16.21 7.03L19.34 3.9C17.45 2.14 14.97 1 12 1C7.69 1 3.99 3.36 2.17 6.96L5.86 9.82C6.77 7.25 9.17 5.38 12 5.38Z" fill="#EA4335" />
              </svg>
              <span>Continue with Google</span>
            </button>
          </>
        )}

        {pendingLink && (
          <button
            type="button"
            onClick={() => {
              setPendingLink(null);
              setError('');
              setPassword('');
            }}
            className="text-sm font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
          >
            Cancel Linking
          </button>
        )}
      </section>

      <footer className="text-center flex flex-col items-center gap-2">
        <Link href="/settings" className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors">
          Import from <span className="text-[var(--md-sys-color-primary)] font-semibold">Letterboxd</span> or{' '}
          <span className="text-[var(--md-sys-color-primary)] font-semibold">Trakt</span>
        </Link>
        <div className="flex items-center gap-3 text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
          <Link href="/privacy" className="hover:text-[var(--md-sys-color-primary)] hover:underline">
            Privacy Policy
          </Link>
          <span aria-hidden="true">·</span>
          <Link href="/terms" className="hover:text-[var(--md-sys-color-primary)] hover:underline">
            Terms of Service
          </Link>
        </div>
      </footer>
    </div>
  );
}

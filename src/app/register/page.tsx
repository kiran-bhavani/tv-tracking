"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signOut,
  signInWithPopup,
  GoogleAuthProvider,
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { Loader2 } from 'lucide-react';
import BrandMark from '@/components/BrandMark';

export default function RegisterPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const router = useRouter();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      return setError('Passwords do not match');
    }

    setLoading(true);

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      await sendEmailVerification(userCredential.user);
      await signOut(auth);
      setIsSuccess(true);
    } catch (err: any) {
      setError(err.message || 'Failed to create account');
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
        setError('An account already exists with this email. Please log in instead.');
      } else {
        setError(err.message || 'Failed to sign in with Google');
      }
    } finally {
      setLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="min-h-screen flex flex-col justify-center px-5 py-10 max-w-md mx-auto">
        <div className="w-full glass-tier-2 rounded-[2rem] p-8 flex flex-col items-center text-center shadow-2xl">
          <div className="w-16 h-16 rounded-2xl glass-tier-1 flex items-center justify-center mb-5">
            <BrandMark size={44} />
          </div>
          <h1 className="text-[28px] font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] mb-3">
            Check Your Email
          </h1>
          <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed mb-7">
            We sent a verification link to <span className="font-semibold text-[var(--md-sys-color-on-surface)]">{email}</span>.
            Please verify your email address before logging in.
          </p>
          <Link
            href="/login"
            className="w-full min-h-12 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] font-bold text-[14px] py-3 flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_24px_-4px_rgba(56,189,248,0.35)] hover:brightness-110 liquid-spring"
          >
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-between px-5 py-8 max-w-md mx-auto">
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
            Create Account
          </h1>
          <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
            Sync your watchlist, episode progress, and diary across every screen.
          </p>
        </div>
      </header>

      <section className="glass-tier-2 rounded-[2rem] p-6 flex flex-col gap-5 my-6 shadow-2xl">
        <div className="bg-[var(--bp-input-bg)] p-1 rounded-full grid grid-cols-2 gap-1 border border-[var(--bp-divider)]">
          <Link
            href="/login"
            className="rounded-full py-2 px-4 text-[13px] font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] text-center liquid-spring"
          >
            Sign In
          </Link>
          <span className="rounded-full py-2 px-4 text-[13px] font-semibold bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] text-center shadow-sm">
            Create Account
          </span>
        </div>

        {error && (
          <div role="alert" className="w-full bg-[var(--md-sys-color-error-container)]/80 border border-[var(--md-sys-color-error)]/40 text-[var(--md-sys-color-on-error-container)] p-3.5 rounded-2xl text-[13px] font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleRegister} className="w-full flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="register-email" className="text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)] px-1">
              Email address
            </label>
            <input
              id="register-email"
              name="username"
              type="email"
              autoComplete="username"
              spellCheck={false}
              autoCapitalize="none"
              enterKeyHint="next"
              placeholder="you@example.com"
              className="w-full min-h-12 rounded-full bg-[var(--bp-input-bg)] border border-[var(--bp-divider)] px-4 py-3 text-[14px] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/50 focus:outline-none focus:border-[var(--md-sys-color-primary-container)] focus:ring-1 focus:ring-[var(--md-sys-color-primary-container)] transition-all"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="register-password" className="text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)] px-1">
              Password (min. 6 characters)
            </label>
            <input
              id="register-password"
              name="new-password"
              type="password"
              autoComplete="new-password"
              enterKeyHint="next"
              placeholder="Create a password"
              className="w-full min-h-12 rounded-full bg-[var(--bp-input-bg)] border border-[var(--bp-divider)] px-4 py-3 text-[14px] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/50 focus:outline-none focus:border-[var(--md-sys-color-primary-container)] focus:ring-1 focus:ring-[var(--md-sys-color-primary-container)] transition-all"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="register-confirm-password" className="text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)] px-1">
              Confirm Password
            </label>
            <input
              id="register-confirm-password"
              name="confirm-password"
              type="password"
              autoComplete="new-password"
              enterKeyHint="done"
              placeholder="Confirm your password"
              className="w-full min-h-12 rounded-full bg-[var(--bp-input-bg)] border border-[var(--bp-divider)] px-4 py-3 text-[14px] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/50 focus:outline-none focus:border-[var(--md-sys-color-primary-container)] focus:ring-1 focus:ring-[var(--md-sys-color-primary-container)] transition-all"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-12 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] font-semibold text-[14px] py-3.5 mt-1 flex items-center justify-center hover:brightness-110 liquid-spring shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_24px_-4px_rgba(56,189,248,0.35)]"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Sign Up'}
          </button>
        </form>

        <div className="w-full flex items-center gap-3">
          <div className="flex-1 h-px bg-[var(--bp-divider)]" />
          <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">or continue with</span>
          <div className="flex-1 h-px bg-[var(--bp-divider)]" />
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={loading}
          className="w-full min-h-12 liquid-glass-pill text-[var(--md-sys-color-on-surface)] font-semibold text-[13px] rounded-full py-3 flex items-center justify-center gap-2.5 hover:bg-[var(--bp-surface-hover)] liquid-spring"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M22.56 12.25C22.56 11.47 22.49 10.72 22.36 10H12V14.26H17.92C17.66 15.63 16.88 16.81 15.69 17.6V20.36H19.26C21.35 18.44 22.56 15.6 22.56 12.25Z" fill="#4285F4"/>
            <path d="M12 23C14.97 23 17.46 22.02 19.26 20.36L15.69 17.6C14.71 18.25 13.46 18.66 12 18.66C9.17001 18.66 6.77001 16.75 5.86001 14.18H2.17001V17.04C3.99001 20.64 7.69001 23 12 23Z" fill="#34A853"/>
            <path d="M5.86001 14.18C5.63001 13.51 5.5 12.78 5.5 12.02C5.5 11.26 5.63001 10.53 5.86001 9.86001V7.00001H2.17001C1.41001 8.52001 1 10.22 1 12.02C1 13.82 1.41001 15.52 2.17001 17.04L5.86001 14.18Z" fill="#FBBC05"/>
            <path d="M12 5.38C13.62 5.38 15.07 5.94 16.21 7.03L19.34 3.9C17.45 2.14 14.97 1 12 1C7.69 1 3.99 3.36 2.17 6.96L5.86 9.82C6.77 7.25 9.17 5.38 12 5.38Z" fill="#EA4335"/>
          </svg>
          Continue with Google
        </button>
      </section>

      <footer className="text-center">
        <p className="text-[var(--md-sys-color-on-surface-variant)] text-[13px]">
          Already have an account?{' '}
          <Link href="/login" className="text-[var(--md-sys-color-primary)] font-semibold hover:underline">
            Sign in
          </Link>
        </p>
      </footer>
    </div>
  );
}

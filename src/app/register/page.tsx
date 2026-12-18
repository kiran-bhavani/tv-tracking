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
      <div className="min-h-screen bg-[var(--md-sys-color-background)] flex flex-col justify-center px-6">
        <div className="w-full max-w-sm mx-auto flex flex-col items-center text-center">
          <div className="mb-6 shadow-lg shadow-[#F43F5E]/20 rounded-2xl overflow-hidden">
            <BrandMark size={64} />
          </div>
          <h1 className="font-display text-3xl font-extrabold text-[var(--md-sys-color-on-surface)] mb-4">Check Your Email</h1>
          <p className="text-[var(--md-sys-color-on-surface-variant)] mb-8">
            We sent a verification link to <span className="font-bold text-[var(--md-sys-color-on-surface)]">{email}</span>.
            Please verify your email address before logging in.
          </p>
          <Link href="/login" className="w-full min-h-12 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold rounded-xl py-3 flex items-center justify-center shadow-lg shadow-[var(--md-sys-color-primary)]/20 hover:opacity-90 transition-all">
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-background)] flex flex-col justify-center px-6 py-12">
      <div className="w-full max-w-sm mx-auto flex flex-col items-center">
        <div className="w-full flex justify-start mb-4">
          <Link
            href="/"
            className="min-h-10 px-3 py-1.5 rounded-full bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] inline-flex items-center gap-1.5 transition-colors"
          >
            <span className="material-symbols-rounded text-[16px]" aria-hidden="true">arrow_back</span>
            Continue as Guest
          </Link>
        </div>
        <div className="mb-6 shadow-lg shadow-[#F43F5E]/20 rounded-2xl overflow-hidden">
          <BrandMark size={64} />
        </div>
        <h1 className="font-display text-3xl font-extrabold text-[var(--md-sys-color-on-surface)] mb-8">Create Account</h1>

        {error && (
          <div role="alert" className="w-full bg-[var(--md-sys-color-error-container)] border border-[var(--md-sys-color-error)]/40 text-[var(--md-sys-color-on-error-container)] p-3 rounded-xl text-sm mb-6 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleRegister} className="w-full space-y-4">
          <div>
            <label htmlFor="register-email" className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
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
              className="w-full min-h-12 bg-[var(--md-sys-color-surface-container-highest)] border border-[var(--md-sys-color-outline-variant)] rounded-xl px-4 py-3 text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)] transition-all"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="register-password" className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
              Password (min. 6 characters)
            </label>
            <input
              id="register-password"
              name="new-password"
              type="password"
              autoComplete="new-password"
              enterKeyHint="next"
              placeholder="Create a password"
              className="w-full min-h-12 bg-[var(--md-sys-color-surface-container-highest)] border border-[var(--md-sys-color-outline-variant)] rounded-xl px-4 py-3 text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)] transition-all"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>
          <div>
            <label htmlFor="register-confirm-password" className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
              Confirm Password
            </label>
            <input
              id="register-confirm-password"
              name="confirm-password"
              type="password"
              autoComplete="new-password"
              enterKeyHint="done"
              placeholder="Confirm your password"
              className="w-full min-h-12 bg-[var(--md-sys-color-surface-container-highest)] border border-[var(--md-sys-color-outline-variant)] rounded-xl px-4 py-3 text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)] transition-all"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-12 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold rounded-xl py-3 mt-4 flex items-center justify-center hover:opacity-90 transition-all shadow-lg shadow-[var(--md-sys-color-primary)]/20"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Sign Up'}
          </button>
        </form>

        <div className="w-full flex items-center gap-4 my-6">
          <div className="flex-1 h-px bg-[var(--md-sys-color-outline-variant)]/50"></div>
          <span className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase">or</span>
          <div className="flex-1 h-px bg-[var(--md-sys-color-outline-variant)]/50"></div>
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={loading}
          className="w-full min-h-12 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-bold rounded-xl py-3 flex items-center justify-center gap-3 hover:bg-[var(--md-sys-color-surface-container-highest)]/50 transition-colors"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M22.56 12.25C22.56 11.47 22.49 10.72 22.36 10H12V14.26H17.92C17.66 15.63 16.88 16.81 15.69 17.6V20.36H19.26C21.35 18.44 22.56 15.6 22.56 12.25Z" fill="#4285F4"/>
            <path d="M12 23C14.97 23 17.46 22.02 19.26 20.36L15.69 17.6C14.71 18.25 13.46 18.66 12 18.66C9.17001 18.66 6.77001 16.75 5.86001 14.18H2.17001V17.04C3.99001 20.64 7.69001 23 12 23Z" fill="#34A853"/>
            <path d="M5.86001 14.18C5.63001 13.51 5.5 12.78 5.5 12.02C5.5 11.26 5.63001 10.53 5.86001 9.86001V7.00001H2.17001C1.41001 8.52001 1 10.22 1 12.02C1 13.82 1.41001 15.52 2.17001 17.04L5.86001 14.18Z" fill="#FBBC05"/>
            <path d="M12 5.38C13.62 5.38 15.07 5.94 16.21 7.03L19.34 3.9C17.45 2.14 14.97 1 12 1C7.69 1 3.99 3.36 2.17 6.96L5.86 9.82C6.77 7.25 9.17 5.38 12 5.38Z" fill="#EA4335"/>
          </svg>
          Continue with Google
        </button>

        <p className="text-[var(--md-sys-color-on-surface-variant)] mt-8 text-sm">
          Already have an account?{' '}
          <Link href="/login" className="text-[var(--md-sys-color-primary)] font-bold">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}

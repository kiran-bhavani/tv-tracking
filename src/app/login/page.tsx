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
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { Loader2 } from 'lucide-react';
import BrandMark from '@/components/BrandMark';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const [pendingLink, setPendingLink] = useState<{ email: string; pendingCred: any } | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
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
        await signOut(auth);
        setError('Please verify your email address. Check your inbox or spam folder for the verification link.');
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
        <BrandMark size={64} className="mb-6 shadow-xl shadow-[#F43F5E]/20" />
        <h1 className="text-3xl font-black text-[var(--md-sys-color-on-surface)] mb-8">
          {pendingLink ? 'Link Accounts' : 'Welcome Back'}
        </h1>

        {error && (
          <div role="alert" className="w-full bg-[var(--md-sys-color-error-container)] border border-[var(--md-sys-color-error)]/40 text-[var(--md-sys-color-on-error-container)] p-3 rounded-xl text-sm mb-6 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="w-full space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
              Email address
            </label>
            <input
              id="login-email"
              name="username"
              type="email"
              autoComplete="username"
              spellCheck={false}
              autoCapitalize="none"
              enterKeyHint="next"
              placeholder="you@example.com"
              className="w-full min-h-12 bg-[var(--md-sys-color-surface-container-highest)] border border-[var(--md-sys-color-outline-variant)] rounded-xl px-4 py-3 text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)] transition-all disabled:opacity-50"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={!!pendingLink}
            />
          </div>
          <div>
            <label htmlFor="login-password" className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
              Password
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              enterKeyHint="done"
              placeholder="Enter password"
              className="w-full min-h-12 bg-[var(--md-sys-color-surface-container-highest)] border border-[var(--md-sys-color-outline-variant)] rounded-xl px-4 py-3 text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)] transition-all"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {!pendingLink && (
            <div className="flex justify-end w-full">
              <Link href="/forgot-password" className="text-xs font-bold text-[var(--md-sys-color-primary)] hover:opacity-80 transition-opacity py-1">
                Forgot Password?
              </Link>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-12 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold rounded-xl py-3 flex items-center justify-center transition-all hover:opacity-90 shadow-lg shadow-[var(--md-sys-color-primary)]/20"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (pendingLink ? 'Verify & Link Account' : 'Log In')}
          </button>
        </form>

        {!pendingLink && (
          <>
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
              Don&apos;t have an account?{' '}
              <Link href="/register" className="text-[var(--md-sys-color-primary)] font-bold">
                Sign up
              </Link>
            </p>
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
            className="mt-6 text-sm font-bold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
          >
            Cancel Linking
          </button>
        )}
      </div>
    </div>
  );
}

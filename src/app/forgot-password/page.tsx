"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { Tv, Loader2, ArrowLeft } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await sendPasswordResetEmail(auth, email);
      setIsSuccess(true);
    } catch (err: any) {
      if (err.code === 'auth/invalid-email') {
        setError('Please enter a valid email address.');
      } else if (err.code === 'auth/too-many-requests') {
        setError('Too many reset attempts. Please wait a few minutes and try again.');
      } else if (err.code === 'auth/network-request-failed') {
        setError('Network error. Please check your connection and try again.');
      } else {
        setIsSuccess(true);
      }
    } finally {
      setLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="min-h-screen bg-[var(--md-sys-color-background)] flex flex-col justify-center px-6">
        <div className="w-full max-w-sm mx-auto flex flex-col items-center text-center">
          <div className="w-16 h-16 bg-[var(--md-sys-color-primary)] rounded-2xl flex items-center justify-center mb-6">
            <Tv className="w-8 h-8 text-[var(--md-sys-color-on-primary)]" />
          </div>
          <h1 className="text-3xl font-black text-[var(--md-sys-color-on-surface)] mb-4">Check Your Email</h1>
          <p className="text-[var(--md-sys-color-on-surface-variant)] mb-8">
            If an account exists for <span className="font-bold text-[var(--md-sys-color-on-surface)]">{email}</span>, we&apos;ve sent a password reset link.
          </p>
          <Link href="/login" className="w-full min-h-12 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold rounded-xl py-3 flex items-center justify-center hover:opacity-90 transition-colors">
            Return to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-background)] flex flex-col justify-center px-6 py-12">
      <div className="w-full max-w-sm mx-auto flex flex-col items-center">
        <div className="w-full flex justify-start mb-4">
          <button
            type="button"
            onClick={() => router.back()}
            className="min-h-11 px-2 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors flex items-center gap-2 font-medium"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
        </div>

        <div className="w-16 h-16 bg-[var(--md-sys-color-primary)] rounded-2xl flex items-center justify-center mb-6 shadow-lg shadow-[var(--md-sys-color-primary)]/20">
          <Tv className="w-8 h-8 text-[var(--md-sys-color-on-primary)]" />
        </div>
        <h1 className="text-3xl font-black text-[var(--md-sys-color-on-surface)] mb-2">Reset Password</h1>
        <p className="text-[var(--md-sys-color-on-surface-variant)] text-center mb-8">
          Enter your email address and we&apos;ll send you a link to reset your password.
        </p>

        {error && (
          <div role="alert" className="w-full bg-[var(--md-sys-color-error-container)] border border-[var(--md-sys-color-error)]/40 text-[var(--md-sys-color-on-error-container)] p-3 rounded-xl text-sm mb-6 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleReset} className="w-full space-y-4">
          <div>
            <label htmlFor="reset-email" className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
              Email address
            </label>
            <input
              id="reset-email"
              name="username"
              type="email"
              autoComplete="username"
              spellCheck={false}
              autoCapitalize="none"
              enterKeyHint="send"
              placeholder="you@example.com"
              className="w-full min-h-12 bg-[var(--md-sys-color-surface-container-highest)] border border-[var(--md-sys-color-outline-variant)] rounded-xl px-4 py-3 text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)] transition-all"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading || !email}
            className="w-full min-h-12 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold rounded-xl py-3 mt-4 flex items-center justify-center disabled:opacity-50 hover:opacity-90 transition-colors shadow-lg shadow-[var(--md-sys-color-primary)]/20"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Send Reset Link'}
          </button>
        </form>
      </div>
    </div>
  );
}

"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import BrandMark from '@/components/BrandMark';
import Spinner from '@/components/ui/Spinner';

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
      <div className="min-h-screen flex flex-col justify-center px-5 py-10 max-w-md mx-auto">
        <div className="w-full glass-tier-2 rounded-[2rem] p-8 flex flex-col items-center text-center shadow-2xl">
          <div className="w-16 h-16 rounded-2xl glass-tier-1 flex items-center justify-center mb-5">
            <BrandMark size={44} />
          </div>
          <h1 className="text-[28px] font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] mb-3">
            Check Your Email
          </h1>
          <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed mb-7">
            If an account exists for <span className="font-semibold text-[var(--md-sys-color-on-surface)]">{email}</span>, we&apos;ve sent a password reset link.
          </p>
          <Link
            href="/login"
            className="w-full min-h-12 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] font-bold text-[14px] py-3 flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_24px_-4px_rgba(255,159,10,0.35)] hover:brightness-110 liquid-spring"
          >
            Return to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-center px-5 py-10 max-w-md mx-auto">
      <div className="w-full mb-5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? router.back() : router.push('/login'))}
          className="px-3.5 py-2 rounded-full liquid-glass-pill text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-surface-hover)] liquid-spring flex items-center gap-1.5 text-[13px] font-semibold"
        >
          <span className="material-symbols-rounded text-[18px]" aria-hidden="true">arrow_back</span>
          <span>Back</span>
        </button>
      </div>

      <section className="w-full glass-tier-2 rounded-[2rem] p-6 sm:p-8 flex flex-col items-center shadow-2xl">
        <div className="w-16 h-16 rounded-2xl glass-tier-1 flex items-center justify-center mb-5">
          <BrandMark size={44} />
        </div>
        <h1 className="text-[28px] font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] mb-2">
          Reset Password
        </h1>
        <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] text-center mb-7">
          Enter your email address and we&apos;ll send you a link to reset your password.
        </p>

        {error && (
          <div role="alert" className="w-full bg-[var(--md-sys-color-error-container)]/80 border border-[var(--md-sys-color-error)]/40 text-[var(--md-sys-color-on-error-container)] p-3.5 rounded-2xl text-[13px] mb-5 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleReset} className="w-full flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="reset-email" className="text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)] px-1">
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
              className="w-full min-h-12 rounded-full bg-[var(--bp-input-bg)] border border-[var(--bp-divider)] px-4 py-3 text-[14px] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/50 focus:outline-none focus:border-[var(--md-sys-color-primary-container)] focus:ring-1 focus:ring-[var(--md-sys-color-primary-container)] transition-all"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading || !email}
            className="w-full min-h-12 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] font-semibold text-[14px] py-3.5 mt-1 flex items-center justify-center disabled:opacity-50 hover:brightness-110 liquid-spring shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_24px_-4px_rgba(255,159,10,0.35)]"
          >
            {loading ? <Spinner className="w-5 h-5" /> : 'Send Reset Link'}
          </button>
        </form>
      </section>
    </div>
  );
}

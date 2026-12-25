"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export default function TraktCallbackPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [message, setMessage] = useState('Connecting Trakt…');

  useEffect(() => {
    if (loading) return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state') || '';
    const expectedState = sessionStorage.getItem('bp-trakt-oauth-state') || '';
    if (!user) {
      setMessage('Sign in to finish connecting Trakt.');
      return;
    }
    if (!code) {
      setMessage('Trakt did not return an authorization code.');
      return;
    }
    if (!state || state !== expectedState) {
      setMessage('Trakt sign-in could not be verified. Start the connection again from Settings.');
      return;
    }

    (async () => {
      try {
        const idToken = await user.getIdToken();
        const redirectUri = `${window.location.origin}/trakt/callback`;
        const res = await fetch('/api/trakt/exchange', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ code, redirectUri, state, expectedState }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not connect Trakt');
        sessionStorage.removeItem('bp-trakt-oauth-state');
        await setDoc(
          doc(db, 'users', user.uid),
          {
            traktAccessToken: '',
            traktRefreshToken: '',
            traktTokenExpiresAt: 0,
            traktUsername: data.username,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
        router.replace('/settings?trakt=connected');
      } catch (err: unknown) {
        setMessage(err instanceof Error ? err.message : 'Could not connect Trakt.');
      }
    })();
  }, [user, loading, router]);

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)]">{message}</p>
    </div>
  );
}

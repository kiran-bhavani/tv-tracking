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
    if (!user) {
      setMessage('Sign in to finish connecting Trakt.');
      return;
    }
    if (!code) {
      setMessage('Trakt did not return an authorization code.');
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
          body: JSON.stringify({ code, redirectUri }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not connect Trakt');
        await setDoc(
          doc(db, 'users', user.uid),
          {
            traktAccessToken: data.accessToken,
            traktRefreshToken: data.refreshToken,
            traktUsername: data.username,
            traktTokenExpiresAt: data.expiresAt,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
        router.replace('/settings?trakt=connected');
      } catch (err: any) {
        setMessage(err?.message || 'Could not connect Trakt.');
      }
    })();
  }, [user, loading, router]);

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)]">{message}</p>
    </div>
  );
}

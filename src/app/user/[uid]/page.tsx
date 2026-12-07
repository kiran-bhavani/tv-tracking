"use client";

import { use, useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import TopNav from '@/components/TopNav';
import { User, Tv, Film, Star, Share2, Loader2, Users } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import Link from 'next/link';
import ShowCard from '@/components/ShowCard';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { AnimatePresence } from 'framer-motion';

const WatchTogetherModal = dynamic(() => import('@/components/WatchTogetherModal'), { ssr: false });

export default function PublicUserProfilePage({ params }: { params: Promise<{ uid: string }> }) {
  const { uid } = use(params);
  const { user } = useAuth();
  const isOwnProfile = Boolean(user?.uid && user.uid === uid);
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [showWatchTogether, setShowWatchTogether] = useState(false);

  useEffect(() => {
    async function loadUser() {
      if (!uid) {
        setError("User profile not found.");
        setLoading(false);
        return;
      }

      try {
        const publicRef = doc(db, 'public_profiles', uid);
        const publicSnap = await getDoc(publicRef);

        if (publicSnap.exists()) {
          setUserData(publicSnap.data());
          setLoading(false);
          return;
        }

        // Fallback only when visiting own profile before public_profiles doc is created
        if (user?.uid === uid) {
          const userRef = doc(db, 'users', uid);
          const userSnap = await getDoc(userRef);

          if (userSnap.exists()) {
            setUserData(userSnap.data());
            setLoading(false);
            return;
          }
        }

        setError("User profile not found.");
        setLoading(false);
        return;
      } catch (err) {
        console.error("Failed to load profile", err);
        setError("Failed to load user profile.");
      } finally {
        setLoading(false);
      }
    }

    loadUser();
  }, [uid, user?.uid]);

  const handleShare = async () => {
    try {
      await navigator.clipboard?.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard errors on restricted contexts
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--md-sys-color-primary)]" />
      </div>
    );
  }

  if (error || !userData) {
    return (
      <div className="min-h-screen bg-background">
        <TopNav title="User Not Found" />
        <div className="flex flex-col items-center justify-center mt-32 px-6 text-center">
          <p className="text-[var(--md-sys-color-on-surface-variant)]">{error}</p>
        </div>
      </div>
    );
  }

  const watchlist = Object.values(userData.watchlist || {}) as any[];
  const movieReviews = Object.entries(userData.movieReviews || {}) as [string, any][];

  return (
    <div className="min-h-screen bg-background pb-28 md:pb-12">
      <TopNav title="User Profile" />

      <div className="max-w-5xl mx-auto">
        <div className="px-6 pt-8 pb-6 border-b border-border bg-[var(--md-sys-color-surface-container)]/30 flex flex-col items-center text-center relative">
          <div className="w-24 h-24 rounded-full bg-[var(--md-sys-color-primary)]/20 border-2 border-[var(--md-sys-color-primary)] flex items-center justify-center mb-4 shadow-xl overflow-hidden relative">
            {userData.photoURL ? (
              <Image
                src={userData.photoURL}
                alt={userData.displayName || 'User avatar'}
                fill
                sizes="96px"
                className="object-cover"
              />
            ) : (
              <User className="w-12 h-12 text-[var(--md-sys-color-primary)]" />
            )}
          </div>

          <h1 className="text-2xl font-black text-[var(--md-sys-color-on-surface)]">
            {userData.displayName || 'BingePulse Viewer'}
          </h1>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1">TV &amp; Movie Enthusiast</p>

          <div className="flex gap-2 mt-4">
            {!isOwnProfile && (
              <button
                type="button"
                onClick={() => setShowWatchTogether(true)}
                className="flex items-center gap-1.5 px-4 py-2.5 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] rounded-full text-xs font-bold shadow-lg hover:opacity-90 transition-colors"
              >
                <Users className="w-4 h-4" />
                <span>Watch Together</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleShare}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-[var(--md-sys-color-primary)]/20 text-[var(--md-sys-color-primary)] rounded-full text-xs font-bold hover:bg-[var(--md-sys-color-primary)]/30 transition-colors"
            >
              <Share2 className="w-4 h-4" />
              {copied ? 'Copied!' : 'Share Profile'}
            </button>
          </div>
        </div>

        <div className="p-6">
          <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-lg mb-4 flex items-center gap-2">
            <Tv className="w-5 h-5 text-[var(--md-sys-color-primary)]" /> Public Watchlist ({watchlist.length})
          </h3>

          {watchlist.length === 0 ? (
            <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] italic">
              No shows or movies on watchlist yet.
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
              {watchlist.map((show: any) => (
                <ShowCard key={`${show.type || 'tv'}_${show.id}`} show={show} className="w-full" />
              ))}
            </div>
          )}
        </div>

        {movieReviews.length > 0 && (
          <div className="p-6 border-t border-border">
            <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-lg mb-4 flex items-center gap-2">
              <Film className="w-5 h-5 text-[var(--md-sys-color-primary)]" /> Movie Reviews ({movieReviews.length})
            </h3>

            <div className="flex flex-col gap-3">
              {movieReviews.map(([movieId, rev]) => {
                const movieMeta =
                  userData.watchlist?.[`movie:${movieId}`] || userData.watchlist?.[movieId];
                return (
                  <div
                    key={movieId}
                    className="bg-[var(--md-sys-color-surface-container)] border border-border/80 rounded-2xl p-4 shadow-sm flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Link
                          href={`/movie/${movieId}`}
                          className="font-bold text-sm text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-primary)] truncate"
                        >
                          {movieMeta?.name || `Movie #${movieId}`}
                        </Link>
                        <div className="flex items-center gap-1 text-amber-500 dark:text-amber-400 font-bold text-xs shrink-0">
                          <Star className="w-3.5 h-3.5 fill-current" /> {rev.rating} / 5
                        </div>
                      </div>
                      <span className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] shrink-0">
                        {rev.watchedDate ? new Date(rev.watchedDate).toLocaleDateString() : ''}
                      </span>
                    </div>
                    {rev.review && (
                      <p className="text-sm text-[var(--md-sys-color-on-surface)] leading-relaxed italic">
                        &ldquo;{rev.review}&rdquo;
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <AnimatePresence>
        {showWatchTogether && (
          <WatchTogetherModal
            targetUserUid={uid}
            targetUserName={userData.displayName || 'User'}
            onClose={() => setShowWatchTogether(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

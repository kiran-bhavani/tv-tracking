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
import { followUser, unfollowUser, isFollowing, listFollowerIds, listFollowingIds } from '@/lib/follows';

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
  const [following, setFollowing] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);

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

  useEffect(() => {
    if (!uid) return;
    listFollowerIds(uid).then((ids) => setFollowerCount(ids.length)).catch(() => setFollowerCount(0));
    listFollowingIds(uid).then((ids) => setFollowingCount(ids.length)).catch(() => setFollowingCount(0));
    if (user?.uid && user.uid !== uid) {
      isFollowing(uid).then(setFollowing).catch(() => setFollowing(false));
    }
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
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--md-sys-color-primary)]" />
      </div>
    );
  }

  if (error || !userData) {
    return (
      <div className="min-h-screen pb-28 md:pb-12">
        <TopNav title="User Not Found" />
        <div className="max-w-md mx-auto mt-24 px-4">
          <div className="glass-tier-2 rounded-[2rem] p-8 text-center flex flex-col items-center gap-3">
            <span className="material-symbols-rounded text-[36px] text-[var(--md-sys-color-primary)]">person_off</span>
            <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)]">{error}</p>
            <Link
              href="/community"
              className="mt-2 px-5 py-2 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] text-[13px] font-bold hover:brightness-110 liquid-spring"
            >
              Back to Community
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const watchlistPublic = Boolean(userData.watchlistPublic);
  const watchlist = watchlistPublic || isOwnProfile ? (Object.values(userData.watchlist || {}) as any[]) : [];
  const movieReviews: [string, any][] = [];

  return (
    <div className="min-h-screen pb-nav">
      <TopNav title="User Profile" />

      <div className="max-w-6xl mx-auto px-4 md:px-8 pt-6 flex flex-col gap-7">
        <section className="glass-tier-1 rounded-[2rem] p-6 sm:p-8 flex flex-col items-center text-center">
          <div className="w-24 h-24 rounded-full bg-[var(--md-sys-color-primary-container)]/15 border-2 border-[var(--md-sys-color-primary-container)]/60 flex items-center justify-center mb-4 shadow-xl overflow-hidden relative">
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

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)]">
            {userData.displayName || 'BingePulse Viewer'}
          </h1>
          <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
            {followerCount} followers · {followingCount} following
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2.5 mt-5">
            {!isOwnProfile && user && (
              <button
                type="button"
                onClick={async () => {
                  if (following) {
                    await unfollowUser(uid);
                    setFollowing(false);
                    setFollowerCount((n) => Math.max(0, n - 1));
                  } else {
                    await followUser(uid);
                    setFollowing(true);
                    setFollowerCount((n) => n + 1);
                  }
                }}
                className="flex items-center gap-1.5 px-5 py-2.5 liquid-glass-pill text-[var(--md-sys-color-on-surface)] rounded-full text-[13px] font-semibold hover:bg-[var(--bp-surface-hover)] liquid-spring"
              >
                {following ? 'Following' : 'Follow'}
              </button>
            )}
            {!isOwnProfile && user && watchlistPublic && (
              <button
                type="button"
                onClick={() => setShowWatchTogether(true)}
                className="flex items-center gap-1.5 px-5 py-2.5 bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] rounded-full text-[13px] font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] hover:brightness-110 liquid-spring"
              >
                <Users className="w-4 h-4" />
                <span>Watch Together</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleShare}
              className="flex items-center gap-1.5 px-5 py-2.5 liquid-glass-pill text-[var(--md-sys-color-on-surface)] rounded-full text-[13px] font-semibold hover:bg-[var(--bp-surface-hover)] liquid-spring"
            >
              <Share2 className="w-4 h-4" />
              {copied ? 'Copied!' : 'Share Profile'}
            </button>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="font-bold text-[var(--md-sys-color-on-surface)] text-[20px] flex items-center gap-2">
            <Tv className="w-5 h-5 text-[var(--md-sys-color-primary)]" /> {watchlistPublic || isOwnProfile ? 'Watchlist' : 'Private Watchlist'} ({watchlist.length})
          </h2>

          {!watchlistPublic && !isOwnProfile ? (
            <div className="glass-tier-1 rounded-[2rem] p-8 text-center text-[14px] text-[var(--md-sys-color-on-surface-variant)]">
              This watchlist is private.
            </div>
          ) : watchlist.length === 0 ? (
            <div className="glass-tier-1 rounded-[2rem] p-8 text-center text-[14px] text-[var(--md-sys-color-on-surface-variant)]">
              No shows or movies on watchlist yet.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {watchlist.map((show: any) => (
                <ShowCard key={`${show.type || 'tv'}_${show.id}`} show={show} className="w-full" />
              ))}
            </div>
          )}
        </section>

        {movieReviews.length > 0 && (
          <section className="flex flex-col gap-4">
            <h2 className="font-bold text-[var(--md-sys-color-on-surface)] text-[20px] flex items-center gap-2">
              <Film className="w-5 h-5 text-[var(--md-sys-color-primary)]" /> Movie Reviews ({movieReviews.length})
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {movieReviews.map(([movieId, rev]) => {
                const movieMeta =
                  userData.watchlist?.[`movie:${movieId}`] || userData.watchlist?.[movieId];
                return (
                  <div
                    key={movieId}
                    className="glass-tier-1 rounded-[1.5rem] p-5 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Link
                          href={`/movie/${movieId}`}
                          className="font-semibold text-[15px] text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-primary)] truncate"
                        >
                          {movieMeta?.name || `Movie #${movieId}`}
                        </Link>
                        <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--md-sys-color-primary-container)]/15 text-[var(--md-sys-color-primary)] font-semibold text-[12px] shrink-0 tabular-nums">
                          <Star className="w-3.5 h-3.5 fill-current" /> {rev.rating} / 5
                        </div>
                      </div>
                      <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] shrink-0 tabular-nums">
                        {rev.watchedDate ? new Date(rev.watchedDate).toLocaleDateString() : ''}
                      </span>
                    </div>
                    {rev.review && (
                      <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed italic">
                        &ldquo;{rev.review}&rdquo;
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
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

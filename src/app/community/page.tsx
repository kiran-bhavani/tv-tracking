"use client";

import { useEffect, useState } from 'react';
import { collection, query, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import TopNav from '@/components/TopNav';
import { formatDistanceToNow } from 'date-fns';
import Link from 'next/link';
import { motion } from 'framer-motion';

function FeedItem({ comment, index }: { comment: any; index: number }) {
  const [revealed, setRevealed] = useState(!comment.isSpoiler);
  const hasEpisode = Number(comment.seasonNumber) > 0 && Number(comment.episodeNumber) > 0;
  const targetHref =
    comment.mediaType === 'movie' ? `/movie/${comment.showId}` : `/show/${comment.showId}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.03, 0.3) }}
      className="flex gap-3 p-4 border-b border-[var(--md-sys-color-outline-variant)]/40 bg-[var(--md-sys-color-background)] hover:bg-[var(--md-sys-color-surface-container)] transition-colors"
    >
      <div className="w-10 h-10 rounded-full bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] flex items-center justify-center flex-shrink-0 mt-1">
        <span className="material-symbols-rounded text-[20px] text-[var(--md-sys-color-on-surface-variant)]">person</span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-0.5">
          <div className="flex items-center gap-2">
            <Link
              href={comment.userId ? `/user/${comment.userId}` : '#'}
              className="font-medium text-[var(--md-sys-color-on-surface)] text-[14px] hover:text-[var(--md-sys-color-primary)] transition-colors"
            >
              {comment.userDisplayName || 'Anonymous'}
            </Link>
            <span className="text-[12px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
              {typeof comment.timestamp?.toDate === 'function' ? formatDistanceToNow(comment.timestamp.toDate(), { addSuffix: true }) : 'recently'}
            </span>
          </div>
          {comment.isSpoiler && (
            <span className="text-[10px] uppercase font-bold tracking-wider text-[var(--md-sys-color-error)] bg-[var(--md-sys-color-error-container)] px-1.5 py-0.5 rounded-[4px]">
              Spoiler
            </span>
          )}
        </div>

        <div className="mb-2">
          <Link href={targetHref} className="text-[12px] font-medium text-[var(--md-sys-color-primary)] hover:underline">
            {comment.showName || `Title #${comment.showId}`}
            {hasEpisode ? ` • S${comment.seasonNumber}E${comment.episodeNumber}` : ''}
          </Link>
        </div>

        <div
          role={!revealed ? 'button' : undefined}
          tabIndex={!revealed ? 0 : undefined}
          aria-label={!revealed ? 'Reveal spoiler comment' : undefined}
          className={`relative transition-all ${!revealed ? 'cursor-pointer group mt-1 focus-visible:outline-2 focus-visible:outline-[var(--md-sys-color-primary)] rounded-lg' : 'mt-1'}`}
          onClick={() => !revealed && setRevealed(true)}
          onKeyDown={(e) => {
            if (!revealed && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              setRevealed(true);
            }
          }}
        >
          <div className={!revealed ? 'blur-md opacity-50 pointer-events-none select-none' : ''}>
            {comment.text && (
              <p className="text-[14px] text-[var(--md-sys-color-on-surface)] leading-relaxed break-words">
                {comment.text}
              </p>
            )}

            {comment.mediaUrl && (
              <div className="mt-3 relative rounded-2xl overflow-hidden border border-[var(--md-sys-color-outline-variant)]/50 inline-block max-w-[250px]">
                <img src={comment.mediaUrl} alt="Reaction GIF" className="w-full h-auto object-cover" loading="lazy" />
              </div>
            )}
          </div>

          {!revealed && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="bg-[var(--md-sys-color-surface-container-high)]/90 backdrop-blur-sm border border-[var(--md-sys-color-outline-variant)] px-3 py-1.5 rounded-full flex items-center gap-2 shadow-sm group-hover:scale-105 transition-transform">
                <span className="material-symbols-rounded text-[16px] text-[var(--md-sys-color-on-surface)]">visibility</span>
                <span className="text-[12px] font-medium text-[var(--md-sys-color-on-surface)]">Reveal Spoiler</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export default function CommunityPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<'reviews' | 'activity'>('reviews');
  const [comments, setComments] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activitiesLoading, setActivitiesLoading] = useState(true);
  const [activitiesError, setActivitiesError] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('tab') === 'activity') {
        setTab('activity');
      } else {
        setTab('reviews');
      }
    }
  }, []);

  const handleTabChange = (nextTab: 'reviews' | 'activity') => {
    setTab(nextTab);
    if (typeof window !== 'undefined') {
      const url = nextTab === 'activity' ? '/community?tab=activity' : '/community';
      window.history.replaceState(null, '', url);
    }
  };

  useEffect(() => {
    const q = query(collection(db, 'comments'), orderBy('timestamp', 'desc'), limit(50));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setComments(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setActivities([]);
      setActivitiesLoading(false);
      return;
    }
    setActivitiesLoading(true);
    setActivitiesError(false);
    const q = query(collection(db, 'activityFeed'), orderBy('timestamp', 'desc'), limit(50));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setActivities(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
        setActivitiesLoading(false);
      },
      () => {
        setActivitiesError(true);
        setActivitiesLoading(false);
      }
    );
    return () => unsubscribe();
  }, [user]);

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-background)] pb-32 md:pb-12">
      <div className="sticky top-0 z-40">
        <TopNav title="Community" />
        <div className="px-4 py-2.5 border-b border-[var(--bp-glass-border)] bg-[var(--bp-header-scrim)] backdrop-blur-2xl flex items-center justify-between gap-3">
          <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-3">
            <div className="inline-flex bg-[var(--bp-track-bg)] p-1 rounded-full border border-[var(--bp-glass-border)]" role="tablist" aria-label="Community feed sections">
          <button
            type="button"
            onClick={() => handleTabChange('reviews')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              tab === 'reviews'
                ? 'bg-[var(--md-sys-color-primary)] text-white'
                : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
            }`}
          >
            Reviews &amp; Comments
          </button>
          <button
            type="button"
            onClick={() => handleTabChange('activity')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              tab === 'activity'
                ? 'bg-[var(--md-sys-color-primary)] text-white'
                : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
            }`}
          >
            Watch Activity
          </button>
          </div>
          <span className="hidden sm:inline text-xs text-[var(--md-sys-color-on-surface-variant)]">
            What everyone is watching
          </span>
        </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto flex flex-col">
        {tab === 'reviews' ? (
          loading ? (
            <div className="p-8 text-center text-[var(--md-sys-color-on-surface-variant)] text-sm">
              Loading community reviews...
            </div>
          ) : comments.length === 0 ? (
            <div className="p-12 text-center text-[var(--md-sys-color-on-surface-variant)] text-sm">
              No community reviews yet. Share your thoughts on any show or movie!
            </div>
          ) : (
            comments.map((comment, idx) => <FeedItem key={comment.id} comment={comment} index={idx} />)
          )
        ) : !user ? (
          <div className="px-4 py-12 text-center">
            <h2 className="text-lg font-semibold text-[var(--md-sys-color-on-surface)]">Sign in for Watch Activity</h2>
            <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] mt-1 mb-4">
              Sign in to see recent episode check-ins from the community.
            </p>
            <Link
              href="/login"
              className="inline-flex px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] text-white text-xs font-bold"
            >
              Sign In
            </Link>
          </div>
        ) : activitiesLoading ? (
          <div className="p-8 text-center text-[var(--md-sys-color-on-surface-variant)] text-sm">
            Loading watch activity...
          </div>
        ) : activitiesError ? (
          <div className="p-12 text-center text-[var(--md-sys-color-error)] text-sm">
            Could not load watch activity. Please try again later.
          </div>
        ) : activities.length === 0 ? (
          <div className="p-12 text-center text-[var(--md-sys-color-on-surface-variant)] text-sm">
            No recent watch activity yet.
          </div>
        ) : (
          activities.map((act) => (
            <div
              key={act.id}
              className="flex items-center justify-between gap-3 p-4 border-b border-[var(--md-sys-color-outline-variant)]/40"
            >
              <div className="min-w-0">
                <p className="text-sm text-[var(--md-sys-color-on-surface)]">
                  <Link
                    href={act.userId ? `/user/${act.userId}` : '#'}
                    className="font-semibold hover:text-[var(--md-sys-color-primary)]"
                  >
                    {act.userDisplayName || 'User'}
                  </Link>{' '}
                  watched{' '}
                  <Link href={`/show/${act.showId}`} className="font-semibold text-[var(--md-sys-color-primary)] hover:underline">
                    {act.showName || `Show #${act.showId}`}
                  </Link>{' '}
                  <span className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    S{act.seasonNumber}E{act.episodeNumber}
                  </span>
                </p>
              </div>
              <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] shrink-0">
                {typeof act.timestamp?.toDate === 'function' ? formatDistanceToNow(act.timestamp.toDate(), { addSuffix: true }) : 'recently'}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

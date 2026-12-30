"use client";

import { useEffect, useState } from 'react';
import { collection, query, orderBy, limit, onSnapshot, where, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import TopNav from '@/components/TopNav';
import { handleTabListKeyDown } from '@/lib/a11y';
import AccountNav from '@/components/AccountNav';
import { formatDistanceToNow } from 'date-fns';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { resolveMediaTitle } from '@/lib/resolveMediaTitle';
import { getHiddenCommentIds, isCommentHidden } from '@/lib/commentModeration';
import { listFollowingIds } from '@/lib/follows';
import CommentActions from '@/components/CommentActions';

function FeedItem({ comment, index }: { comment: any; index: number }) {
  const [revealed, setRevealed] = useState(!comment.isSpoiler);
  const [title, setTitle] = useState(comment.showName || '');
  const hasEpisode = Number(comment.seasonNumber) > 0 && Number(comment.episodeNumber) > 0;
  const targetHref =
    comment.mediaType === 'movie' ? `/movie/${comment.showId}` : `/show/${comment.showId}`;

  useEffect(() => {
    let active = true;
    resolveMediaTitle(comment.mediaType, Number(comment.showId), comment.showName).then((resolved) => {
      if (active) setTitle(resolved);
    });
    return () => {
      active = false;
    };
  }, [comment.mediaType, comment.showId, comment.showName]);

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.03, 0.25) }}
      className="glass-tier-1 rounded-[2rem] p-5 hover:bg-[var(--bp-surface-hover)] liquid-spring"
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[var(--md-sys-color-primary-container)]/15 border border-[var(--md-sys-color-primary-container)]/35 flex items-center justify-center flex-shrink-0 text-[var(--md-sys-color-primary-container)]">
            <span className="material-symbols-rounded text-[20px]">person</span>
          </div>
          <div className="min-w-0">
            <div className="text-[14px] text-[var(--md-sys-color-on-surface)] flex flex-wrap items-center gap-1.5">
              <Link
                href={comment.userId ? `/user/${comment.userId}` : '#'}
                className="font-semibold hover:text-[var(--md-sys-color-primary)] transition-colors"
              >
                {comment.userDisplayName || 'Anonymous'}
              </Link>
              <span className="text-[var(--md-sys-color-on-surface-variant)]">on</span>
              <Link href={targetHref} className="font-semibold text-[var(--md-sys-color-primary)] hover:underline truncate">
                {title || comment.showName || `Title #${comment.showId}`}
                {hasEpisode ? ` · S${comment.seasonNumber}E${comment.episodeNumber}` : ''}
              </Link>
            </div>
            <div className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              {typeof comment.timestamp?.toDate === 'function'
                ? formatDistanceToNow(comment.timestamp.toDate(), { addSuffix: true })
                : 'recently'}
            </div>
          </div>
        </div>

        {comment.isSpoiler && (
          <span className="px-2.5 py-1 rounded-full bg-[var(--md-sys-color-error-container)]/60 text-[var(--md-sys-color-error)] text-[10px] font-bold uppercase tracking-wider shrink-0">
            Spoiler
          </span>
        )}
      </div>

      <div
        role={!revealed ? 'button' : undefined}
        tabIndex={!revealed ? 0 : undefined}
        aria-label={!revealed ? 'Reveal spoiler comment' : undefined}
        className={`relative transition-all ${
          !revealed
            ? 'cursor-pointer group mt-1 focus-visible:outline-2 focus-visible:outline-[var(--md-sys-color-primary-container)] rounded-xl'
            : 'mt-1'
        }`}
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
            <p className="text-[14px] text-[var(--md-sys-color-on-surface)]/90 leading-relaxed break-words">
              {comment.text}
            </p>
          )}

          {comment.mediaUrl && (
            <div className="mt-3 relative rounded-2xl overflow-hidden border border-[var(--bp-divider)] inline-block max-w-[260px]">
              <Image src={comment.mediaUrl} alt="Reaction GIF" width={260} height={180} unoptimized className="w-full h-auto object-cover" />
            </div>
          )}
        </div>

        {!revealed && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="glass-tier-2 px-4 py-2 rounded-full flex items-center gap-2 shadow-lg group-hover:scale-105 transition-transform">
              <span className="material-symbols-rounded text-[16px] text-[var(--md-sys-color-primary-container)]">visibility</span>
              <span className="text-[12px] font-semibold text-[var(--md-sys-color-on-surface)]">Reveal Spoiler</span>
            </div>
          </div>
        )}
      </div>
      <CommentActions comment={{ ...comment, isNative: true }} />
    </motion.article>
  );
}

export default function CommunityPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<'reviews' | 'activity' | 'friends'>('reviews');
  const [comments, setComments] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [activitiesLoading, setActivitiesLoading] = useState(true);
  const [activitiesError, setActivitiesError] = useState(false);
  const [commentsError, setCommentsError] = useState(false);
  const [commentsReload, setCommentsReload] = useState(0);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('tab') === 'activity') {
        setTab('activity');
      } else if (params.get('tab') === 'friends') {
        setTab('friends');
      } else {
        setTab('reviews');
      }
    }
  }, []);

  const handleTabChange = (nextTab: 'reviews' | 'activity' | 'friends') => {
    setTab(nextTab);
    if (typeof window !== 'undefined') {
      const url = nextTab === 'reviews' ? '/community' : `/community?tab=${nextTab}`;
      window.history.replaceState(null, '', url);
    }
  };

  useEffect(() => {
    setHiddenIds(getHiddenCommentIds());
    const onHidden = () => setHiddenIds(getHiddenCommentIds());
    window.addEventListener('bp:comments-hidden', onHidden);
    return () => window.removeEventListener('bp:comments-hidden', onHidden);
  }, []);

  useEffect(() => {
    if (!user) {
      setFollowingIds([]);
      return;
    }
    listFollowingIds(user.uid).then(setFollowingIds).catch(() => setFollowingIds([]));
  }, [user]);

  useEffect(() => {
    setCommentsError(false);
    setLoading(true);
    const q = query(collection(db, 'comments'), orderBy('timestamp', 'desc'), limit(50));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const seen = new Set<string>();
        const next: any[] = [];
        for (const docSnap of snapshot.docs) {
          const data: any = { id: docSnap.id, isNative: true, ...docSnap.data() };
          if (data.hidden) continue;
          const key = `${data.userId || ''}|${data.showId}|${data.seasonNumber || 0}|${data.episodeNumber || 0}|${data.text || ''}|${data.mediaUrl || ''}`;
          if (seen.has(key)) continue;
          seen.add(key);
          next.push(data);
        }
        setComments(next);
        setLoading(false);
      },
      () => {
        setCommentsError(true);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, [commentsReload]);

  useEffect(() => {
    if (!user) {
      setActivities([]);
      setActivitiesLoading(false);
      return;
    }
    setActivitiesLoading(true);
    setActivitiesError(false);
    if (tab === 'friends') {
      let cancelled = false;
      (async () => {
        try {
          const ids = followingIds.slice(0, 30);
          if (ids.length === 0) {
            if (!cancelled) {
              setActivities([]);
              setActivitiesLoading(false);
            }
            return;
          }
          const chunks: string[][] = [];
          for (let i = 0; i < ids.length; i += 10) chunks.push(ids.slice(i, i + 10));
          const snaps = await Promise.all(
            chunks.map((chunk) =>
              getDocs(query(collection(db, 'activityFeed'), where('userId', 'in', chunk), orderBy('timestamp', 'desc'), limit(50)))
            )
          );
          const next = snaps
            .flatMap((snap) => snap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })))
            .toSorted((a: any, b: any) => {
              const aTime = a.timestamp?.toMillis?.() || 0;
              const bTime = b.timestamp?.toMillis?.() || 0;
              return bTime - aTime;
            });
          if (!cancelled) {
            setActivities(next);
            setActivitiesLoading(false);
          }
        } catch {
          if (!cancelled) {
            setActivitiesError(true);
            setActivitiesLoading(false);
          }
        }
      })();
      return () => {
        cancelled = true;
      };
    }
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
  }, [user, tab, followingIds]);

  return (
    <div className="min-h-screen pb-nav">
      <TopNav title="Community" />

      <div className="max-w-7xl mx-auto px-4 md:px-8 pt-6 flex flex-col gap-7">
        <AccountNav />
        {/* Page Header + Filter Pills */}
        <section className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="hidden md:block text-[32px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
              Community
            </h1>
            <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
              Activity from viewers, episode reactions, and trending critiques
            </p>
          </div>

          <div
            className="flex items-center gap-1.5 p-1 rounded-full glass-tier-1"
            role="tablist"
            aria-label="Community feed sections"
            onKeyDown={handleTabListKeyDown}
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'reviews'}
              tabIndex={tab === 'reviews' ? 0 : -1}
              onClick={() => handleTabChange('reviews')}
              className={`px-4 py-1.5 rounded-full text-[13px] font-semibold liquid-spring ${
                tab === 'reviews'
                  ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)]'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              Reviews &amp; Comments
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'activity'}
              tabIndex={tab === 'activity' ? 0 : -1}
              onClick={() => handleTabChange('activity')}
              className={`px-4 py-1.5 rounded-full text-[13px] font-semibold liquid-spring ${
                tab === 'activity'
                  ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)]'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              Watch Activity
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'friends'}
              onClick={() => handleTabChange('friends')}
              className={`px-4 py-1.5 rounded-full text-[13px] font-semibold liquid-spring ${
                tab === 'friends'
                  ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)]'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              Friends
            </button>
          </div>
        </section>

        {/* Feed Container */}
        <div className="max-w-4xl w-full flex flex-col gap-4">
          {tab === 'reviews' ? (
            loading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-32 rounded-[2rem] bg-[var(--bp-surface-subtle)] animate-pulse" />
                ))}
              </div>
            ) : commentsError ? (
              <div className="glass-tier-1 rounded-[2rem] p-10 text-center flex flex-col items-center gap-3">
                <p className="text-sm text-[var(--md-sys-color-error)]">Could not load community reviews.</p>
                <button
                  type="button"
                  onClick={() => setCommentsReload((n) => n + 1)}
                  className="min-h-11 px-5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] text-xs font-bold"
                >
                  Retry
                </button>
              </div>
            ) : comments.length === 0 ? (
              <div className="glass-tier-1 rounded-[2rem] p-12 text-center text-[var(--md-sys-color-on-surface-variant)] text-sm">
                No community reviews yet. Share your thoughts on any show or movie!
              </div>
            ) : (
              comments
                .filter((comment) => !isCommentHidden(comment.id, hiddenIds))
                .map((comment, idx) => <FeedItem key={comment.id} comment={comment} index={idx} />)
            )
          ) : !user ? (
            <div className="glass-tier-1 rounded-[2rem] p-10 text-center flex flex-col items-center gap-3">
              <h2 className="text-lg font-semibold text-[var(--md-sys-color-on-surface)]">
                {tab === 'friends' ? 'Sign in for Friends' : 'Sign in for Watch Activity'}
              </h2>
              <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-sm">
                {tab === 'friends'
                  ? 'Sign in to follow people and see their watch activity here.'
                  : 'Sign in to see recent episode check-ins from the community.'}
              </p>
              <Link
                href="/login"
                className="mt-2 inline-flex px-6 py-2.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] text-xs font-bold hover:brightness-110"
              >
                Sign In
              </Link>
            </div>
          ) : activitiesLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 rounded-[1.5rem] bg-[var(--bp-surface-subtle)] animate-pulse" />
              ))}
            </div>
          ) : activitiesError ? (
            <div className="glass-tier-1 rounded-[2rem] p-10 text-center text-[var(--md-sys-color-error)] text-sm">
              Could not load watch activity. Please try again later.
            </div>
          ) : (tab === 'friends' ? activities.filter((act) => followingIds.includes(act.userId)) : activities).length === 0 ? (
            <div className="glass-tier-1 rounded-[2rem] p-10 text-center text-[var(--md-sys-color-on-surface-variant)] text-sm">
              {tab === 'friends'
                ? 'Follow people from their public profiles to see their watch activity here.'
                : 'No recent watch activity yet.'}
            </div>
          ) : (
            (tab === 'friends' ? activities.filter((act) => followingIds.includes(act.userId)) : activities).map((act) => (
              <div
                key={act.id}
                className="glass-tier-1 rounded-[1.5rem] flex items-center justify-between gap-4 p-4 hover:bg-[var(--bp-surface-hover)] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[var(--md-sys-color-primary-container)]/15 text-[var(--md-sys-color-primary-container)] flex items-center justify-center shrink-0">
                    <span className="material-symbols-rounded text-[18px]">tv</span>
                  </div>
                  <p className="text-[14px] text-[var(--md-sys-color-on-surface)] truncate">
                    <Link
                      href={act.userId ? `/user/${act.userId}` : '#'}
                      className="font-semibold hover:text-[var(--md-sys-color-primary)]"
                    >
                      {act.userDisplayName || 'User'}
                    </Link>{' '}
                    <span className="text-[var(--md-sys-color-on-surface-variant)]">watched</span>{' '}
                    <Link href={`/show/${act.showId}`} className="font-semibold text-[var(--md-sys-color-primary)] hover:underline">
                      {act.showName || `Show #${act.showId}`}
                    </Link>{' '}
                    <span className="font-mono-tech text-xs text-[var(--md-sys-color-on-surface-variant)]">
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
    </div>
  );
}

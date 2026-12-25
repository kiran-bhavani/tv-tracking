"use client";

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { collection, addDoc, query, where, orderBy, limit, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { formatDistanceToNow } from 'date-fns';
import { fetchRedditComments } from '@/lib/audienceReviews';
import { fetchJikanAnimeReviews } from '@/lib/additionalReviews';
import { fetchSocialComments } from '@/lib/socialComments';
import { showAppToast } from './ui/ToastProvider';
import Link from 'next/link';
import CommentActions from './CommentActions';
import { getHiddenCommentIds, isCommentHidden } from '@/lib/commentModeration';

interface ShowCommentsProps {
  id: number;
  type: 'show' | 'movie';
  title: string;
  isAnime?: boolean;
}

function CommentCard({ comment, onHidden }: { comment: any; onHidden?: (id: string) => void }) {
  const [revealed, setRevealed] = useState(!comment.isSpoiler);

  const isCritic = Boolean(comment.isCritic);

  return (
    <div className={`p-4 rounded-[var(--radius-xl)] border transition-all ${isCritic ? 'bg-[var(--md-sys-color-tertiary-container)] border-[var(--md-sys-color-tertiary)]/30' : 'bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)]/80'}`}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs overflow-hidden ${isCritic ? 'bg-[var(--md-sys-color-tertiary)] text-[var(--md-sys-color-on-tertiary)]' : 'bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)]'}`}>
            {comment.avatar ? (
              <Image src={comment.avatar} alt={comment.userDisplayName} width={28} height={28} unoptimized className="w-full h-full object-cover" />
            ) : isCritic ? (
              <span className="material-symbols-rounded text-[14px]">workspace_premium</span>
            ) : (
              <span className="material-symbols-rounded text-[14px]">person</span>
            )}
          </div>
          <span className="font-medium text-[14px] text-[var(--md-sys-color-on-surface)]">{comment.userDisplayName}</span>
          {isCritic && (
            <span className="flex items-center gap-1 text-[10px] font-bold uppercase bg-[var(--md-sys-color-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)] px-2 py-0.5 rounded-full border border-[var(--md-sys-color-tertiary)]/40">
              <span className="material-symbols-rounded text-[12px]">verified</span> Critic
            </span>
          )}
        </div>
        {comment.timestamp && typeof comment.timestamp.toDate === 'function' && (
          <span className="text-[12px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
            {formatDistanceToNow(comment.timestamp.toDate(), { addSuffix: true })}
          </span>
        )}
      </div>

      <div className="relative">
        <div className={!revealed ? 'blur-md opacity-40 select-none' : ''}>
          {comment.text && (
            <p className="text-[14px] text-[var(--md-sys-color-on-surface)] leading-relaxed break-words">{comment.text}</p>
          )}
          {comment.mediaUrl && (
            <div className="mt-2 relative rounded-xl overflow-hidden border border-[var(--md-sys-color-outline-variant)]/50 inline-block max-w-[240px]">
              <Image src={comment.mediaUrl} alt="Reaction GIF" width={240} height={180} unoptimized className="w-full h-auto object-cover" />
            </div>
          )}
        </div>

        {!revealed && (
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="absolute inset-0 w-full flex items-center justify-center"
          >
            <div className="bg-[var(--md-sys-color-surface-container-high)]/90 border border-[var(--md-sys-color-outline-variant)] px-3 py-1 rounded-full text-[12px] font-medium flex items-center gap-1.5 shadow-sm text-[var(--md-sys-color-on-surface)]">
              <span className="material-symbols-rounded text-[14px]">visibility</span> Tap to Reveal Spoiler
            </div>
          </button>
        )}
      </div>
      <CommentActions comment={comment} onHidden={onHidden} />
    </div>
  );
}

export default function ShowComments({ id, type, title, isAnime = false }: ShowCommentsProps) {
  const { user } = useAuth();
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isSpoiler, setIsSpoiler] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);

  useEffect(() => {
    setHiddenIds(getHiddenCommentIds());
    const onHidden = () => setHiddenIds(getHiddenCommentIds());
    window.addEventListener('bp:comments-hidden', onHidden);
    return () => window.removeEventListener('bp:comments-hidden', onHidden);
  }, []);

  useEffect(() => {
    let isCancelled = false;
    let firestoreComments: any[] = [];
    let externalReviews: any[] = [];
    setLoadError(false);
    setLoading(true);

    function combine() {
      if (isCancelled) return;
      setComments([...firestoreComments, ...externalReviews]);
      setLoading(false);
    }

    async function loadExternal() {
      try {
        const [reddit, trakt, anime] = await Promise.all([
          fetchRedditComments(title),
          fetchSocialComments(type, title, id),
          isAnime ? fetchJikanAnimeReviews(title) : Promise.resolve([])
        ]);

        const mappedReddit = reddit.map(r => ({
          id: r.id,
          userDisplayName: r.author,
          avatar: r.avatar,
          text: r.text,
          isSpoiler: r.isSpoiler,
          isCritic: false
        }));

        const mappedTrakt = trakt.map(t => ({
          id: t.id,
          userDisplayName: `${t.author} (${t.platform})`,
          avatar: t.avatar,
          text: t.comment,
          isSpoiler: t.isSpoiler,
          isCritic: false
        }));

        const mappedAnime = anime.map(a => ({
          id: a.id,
          userDisplayName: `${a.author} (MyAnimeList)`,
          avatar: a.avatar,
          text: a.text,
          isSpoiler: a.isSpoiler,
          isCritic: false
        }));

        externalReviews = [...mappedReddit, ...mappedTrakt, ...mappedAnime];
        combine();
      } catch (err) {
        console.error("External reviews load error:", err);
        combine();
      }
    }

    loadExternal();

    const targetMediaType = type === 'movie' ? 'movie' : 'tv';
    const q = query(
      collection(db, 'comments'),
      where('showId', '==', id),
      where('mediaType', '==', targetMediaType),
      where('seasonNumber', '==', 0),
      orderBy('timestamp', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      firestoreComments = snapshot.docs.map(doc => ({ id: doc.id, isNative: true, ...doc.data() }));
      combine();
    }, (err) => {
      console.error("Firestore show comments error:", err);
      if (!isCancelled) {
        setLoadError(true);
        setLoading(false);
      }
    });

    return () => {
      isCancelled = true;
      unsubscribe();
    };
  }, [id, type, title, isAnime, reloadNonce]);

  const [cooldown, setCooldown] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !user || cooldown) return;

    setCooldown(true);
    try {
      await addDoc(collection(db, 'comments'), {
        showId: id,
        showName: String(title || '').slice(0, 300),
        mediaType: type === 'movie' ? 'movie' : 'tv',
        seasonNumber: 0,
        episodeNumber: 0,
        userId: user.uid,
        userDisplayName: (user.displayName || user.email?.split('@')[0] || 'User').slice(0, 120),
        text: newComment.trim().slice(0, 500),
        isSpoiler,
        timestamp: serverTimestamp()
      });
      setNewComment('');
      setIsSpoiler(false);
      showAppToast('Review posted!', 'success');
    } catch (err) {
      console.error("Error submitting show comment:", err);
      showAppToast('Could not post review. Please try again.', 'error');
    } finally {
      setTimeout(() => setCooldown(false), 3000);
    }
  };

  return (
    <div className="px-4 mt-10 pt-8 border-t border-[var(--md-sys-color-outline-variant)]/60">
      <div className="flex items-center gap-2 mb-4">
        <span className="material-symbols-rounded text-[20px] text-[var(--md-sys-color-primary)]">chat</span>
        <h3 className="font-medium text-[var(--md-sys-color-on-surface)] text-xl">Reviews & Audience Comments ({comments.length})</h3>
      </div>

      {user ? (
        <form onSubmit={handleSubmit} className="mb-6 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/80 p-3.5 rounded-[var(--radius-xl)] shadow-sm">
          <input
            type="text"
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder={`Share your review of ${title}...`}
            maxLength={500}
            className="w-full bg-transparent text-[14px] text-[var(--md-sys-color-on-surface)] placeholder-[var(--md-sys-color-on-surface-variant)] outline-none mb-3"
          />
          <div className="flex items-center justify-between pt-2 border-t border-[var(--md-sys-color-outline-variant)]/40">
            <label className="flex items-center gap-1.5 cursor-pointer text-[12px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
              <input type="checkbox" checked={isSpoiler} onChange={(e) => setIsSpoiler(e.target.checked)} className="rounded" />
              Contains Spoilers
            </label>
            <button type="submit" disabled={!newComment.trim()} className="px-4 py-1.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-medium text-[12px] disabled:opacity-50">
              Post Review
            </button>
          </div>
        </form>
      ) : (
        <div className="mb-6 glass-panel rounded-xl p-4 flex items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)]">
            Sign in to share your review or join the discussion.
          </p>
          <Link
            href="/login"
            className="shrink-0 px-4 py-1.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-bold hover:opacity-90 transition-opacity"
          >
            Sign In
          </Link>
        </div>
      )}

      <div className="space-y-3">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-6 text-[12px] text-[var(--md-sys-color-on-surface-variant)]">
            <span className="material-symbols-rounded text-[16px] animate-spin text-[var(--md-sys-color-primary)]">sync</span> Loading reviews...
          </div>
        ) : loadError ? (
          <div className="text-center py-4 flex flex-col items-center gap-2">
            <p className="text-[13px] text-[var(--md-sys-color-error)]">Could not load reviews.</p>
            <button type="button" onClick={() => setReloadNonce((n) => n + 1)} className="min-h-11 px-4 rounded-full glass-tier-1 text-[13px] font-semibold">
              Retry
            </button>
          </div>
        ) : comments.filter((c) => !c.hidden && !isCommentHidden(c.id, hiddenIds)).length === 0 ? (
          <p className="text-center text-[12px] text-[var(--md-sys-color-on-surface-variant)] py-4 bg-[var(--md-sys-color-surface-container)]/50 rounded-[var(--radius-xl)]">Be the first to review {title}!</p>
        ) : (
          comments.filter((c) => !c.hidden && !isCommentHidden(c.id, hiddenIds)).map(c => (
            <CommentCard key={c.id} comment={c} onHidden={(id) => setHiddenIds((prev) => [...prev, id])} />
          ))
        )}
      </div>
    </div>
  );
}

"use client";

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { collection, addDoc, query, where, orderBy, limit, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { formatDistanceToNow } from 'date-fns';
import { useStore, findWatchlistItem } from '@/store/useStore';
import { fetchSocialComments } from '@/lib/socialComments';
import { fetchRedditComments } from '@/lib/audienceReviews';
import { fetchJikanAnimeReviews } from '@/lib/additionalReviews';
import { showAppToast } from './ui/ToastProvider';
import CommentActions from './CommentActions';
import { getHiddenCommentIds, isCommentHidden } from '@/lib/commentModeration';

const REACTION_GIFS = [
  "https://media.giphy.com/media/26ufdipQqUpiX5LEo/giphy.gif",
  "https://media.giphy.com/media/l0HlvtIPzPdt2usKs/giphy.gif",
  "https://media.giphy.com/media/3o7TKyPpWvFrpwSkhO/giphy.gif",
  "https://media.giphy.com/media/fsQbx1hX7hPBBpIM5b/giphy.gif",
  "https://media.giphy.com/media/3o6Zt4HU9uwXmXSAuI/giphy.gif",
  "https://media.giphy.com/media/jUwpNzg9IcyrK/giphy.gif"
];

// Helper Component for Spoiler Comments
function CommentItem({ comment, onHidden }: { comment: any; onHidden?: (id: string) => void }) {
  const [revealed, setRevealed] = useState(!comment.isSpoiler);
  
  return (
    <div className="flex gap-3 relative">
      <div className="w-8 h-8 rounded-full bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] flex items-center justify-center flex-shrink-0 mt-1 z-10 relative overflow-hidden">
        {comment.avatar ? (
          <Image src={comment.avatar} alt={comment.userDisplayName} width={32} height={32} unoptimized className="w-full h-full object-cover" />
        ) : (
          <span className="material-symbols-rounded text-[16px] text-[var(--md-sys-color-on-surface-variant)]">person</span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 mb-1">
          <span className="font-medium text-[var(--md-sys-color-on-surface)] text-[14px]">{comment.userDisplayName}</span>
          <span className="text-[12px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
            {comment.timestamp ? (typeof comment.timestamp.toDate === 'function' ? formatDistanceToNow(comment.timestamp.toDate(), { addSuffix: true }) : 'recently') : 'just now'}
          </span>
          {comment.isSpoiler && (
            <span className="text-[10px] uppercase font-bold tracking-wider text-[var(--md-sys-color-error)] bg-[var(--md-sys-color-error-container)] px-2 py-0.5 rounded-[4px] flex items-center gap-1">
              <span className="material-symbols-rounded text-[12px]">visibility_off</span> Spoiler
            </span>
          )}
        </div>
        
        <div className="relative">
          <div className={!revealed ? 'blur-md opacity-50 pointer-events-none select-none' : ''}>
            {comment.text && (
              <p className="text-[14px] text-[var(--md-sys-color-on-surface)] leading-relaxed bg-[var(--md-sys-color-surface-container)] p-3 rounded-[var(--radius-lg)] rounded-tl-none inline-block border border-[var(--md-sys-color-outline-variant)]/50 break-words max-w-full">
                {comment.text}
              </p>
            )}
            
            {comment.mediaUrl && (
              <div className="mt-2 relative rounded-[var(--radius-lg)] overflow-hidden border border-[var(--md-sys-color-outline-variant)]/50 inline-block max-w-[200px] sm:max-w-[250px]">
                <Image src={comment.mediaUrl} alt="Reaction GIF" width={250} height={180} unoptimized className="w-full h-auto object-cover" />
              </div>
            )}
          </div>
          
          {!revealed && (
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="absolute inset-0 w-full flex items-center justify-center group"
            >
              <div className="bg-[var(--md-sys-color-surface-container-high)]/90 backdrop-blur-sm border border-[var(--md-sys-color-outline-variant)] px-3 py-1.5 rounded-full flex items-center gap-2 shadow-sm group-hover:scale-105 transition-transform">
                <span className="material-symbols-rounded text-[16px] text-[var(--md-sys-color-on-surface)]">visibility</span>
                <span className="text-[12px] font-medium text-[var(--md-sys-color-on-surface)]">Tap to Reveal</span>
              </div>
            </button>
          )}
        </div>
      </div>
      <CommentActions comment={comment} onHidden={onHidden} />
    </div>
  );
}

interface EpisodeCommentsProps {
  showId: number;
  seasonNumber: number;
  episodeNumber: number;
  showTitle?: string;
  isAnime?: boolean;
}

export default function EpisodeComments({ showId, seasonNumber, episodeNumber, showTitle = 'Show', isAnime }: EpisodeCommentsProps) {
  const { user } = useAuth();
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isSpoiler, setIsSpoiler] = useState(false);
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [selectedGif, setSelectedGif] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [cooldown, setCooldown] = useState(false);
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
    let socialComments: any[] = [];
    setLoadError(false);
    setLoading(true);

    function combineComments() {
      if (isCancelled) return;
      const all = [...firestoreComments, ...socialComments];
      setComments(all);
      setLoading(false);
    }

    async function loadSocial() {
      try {
        const wlItem = findWatchlistItem(useStore.getState().watchlist, showId, 'tv');
        const resolvedIsAnime = Boolean(
          isAnime ||
            (wlItem?.genres?.some((g) => g.id === 16) && wlItem?.original_language === 'ja')
        );

        const [socialData, redditData, malData] = await Promise.all([
          fetchSocialComments('episode', showTitle, showId, seasonNumber, episodeNumber),
          fetchRedditComments(showTitle, seasonNumber, episodeNumber),
          resolvedIsAnime ? fetchJikanAnimeReviews(showTitle) : Promise.resolve([])
        ]);

        const mappedSocial = socialData.map(s => ({
          id: s.id,
          userDisplayName: `${s.author} (${s.platform})`,
          avatar: s.avatar,
          text: s.comment,
          isSpoiler: s.isSpoiler,
          timestamp: null
        }));

        const mappedReddit = redditData.map(r => ({
          id: r.id,
          userDisplayName: r.author,
          avatar: r.avatar,
          text: r.text,
          isSpoiler: r.isSpoiler,
          timestamp: null
        }));

        const mappedMal = malData.map(m => ({
          id: m.id,
          userDisplayName: `${m.author} (MyAnimeList)`,
          avatar: m.avatar,
          text: m.text,
          isSpoiler: m.isSpoiler,
          timestamp: null
        }));

        socialComments = [
          ...mappedSocial,
          ...mappedReddit,
          ...mappedMal
        ];
        combineComments();
      } catch (err) {
        console.error("Social comments load error", err);
        combineComments();
      }
    }

    loadSocial();

    const q = query(
      collection(db, 'comments'),
      where('showId', '==', showId),
      where('seasonNumber', '==', seasonNumber),
      where('episodeNumber', '==', episodeNumber),
      orderBy('timestamp', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      firestoreComments = snapshot.docs.map(doc => ({
        id: doc.id,
        isNative: true,
        ...doc.data()
      }));
      combineComments();
    }, (error) => {
      console.error("Error fetching comments", error);
      if (!isCancelled) {
        setLoadError(true);
        setLoading(false);
      }
    });

    return () => {
      isCancelled = true;
      unsubscribe();
    };
  }, [showId, seasonNumber, episodeNumber, showTitle, isAnime, reloadNonce]);


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!newComment.trim() && !selectedGif) || !user || cooldown) return;
    if (newComment.trim().length > 500) return;

    setCooldown(true);
    setTimeout(() => setCooldown(false), 5000);

    try {
      await addDoc(collection(db, 'comments'), {
        showId,
        showName: String(showTitle || '').slice(0, 300),
        mediaType: 'tv',
        seasonNumber,
        episodeNumber,
        userId: user.uid,
        userDisplayName: (user.displayName || user.email?.split('@')[0] || 'User').slice(0, 120),
        text: newComment.trim().slice(0, 500),
        mediaUrl: selectedGif,
        isSpoiler: isSpoiler,
        timestamp: serverTimestamp()
      });
      setNewComment('');
      setSelectedGif(null);
      setIsSpoiler(false);
      setShowGifPicker(false);
      showAppToast('Comment posted!', 'success');
    } catch (error) {
      console.error("Error posting comment:", error);
      showAppToast('Could not post comment. Please try again.', 'error');
    }
  };

  return (
    <div className="mt-8 border-t border-[var(--md-sys-color-outline-variant)]/50 pt-6">
      <div className="flex items-center gap-2 mb-4">
        <span className="material-symbols-rounded text-[20px] text-[var(--md-sys-color-on-surface)]">chat</span>
        <h3 className="font-medium text-[var(--md-sys-color-on-surface)] text-lg">Comments ({comments.length})</h3>
      </div>

      {/* Comment Form */}
      {user ? (
        <div className="mb-6 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/50 rounded-[var(--radius-xl)] p-3 shadow-sm relative">
          
          {/* Selected GIF Preview */}
          {selectedGif && (
            <div className="relative inline-block mb-3 group">
              <Image src={selectedGif} alt="Selected GIF" width={128} height={96} unoptimized className="w-32 h-auto rounded-[var(--radius-md)] border border-[var(--md-sys-color-outline-variant)]" />
              <button
                type="button"
                aria-label="Remove selected GIF"
                onClick={() => setSelectedGif(null)}
                className="absolute -top-2 -right-2 w-6 h-6 bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)] rounded-full flex items-center justify-center sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shadow-sm"
              >
                <span className="material-symbols-rounded text-[14px]">close</span>
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="What did you think of this episode?"
              maxLength={500}
              className="flex-1 bg-transparent px-2 text-[14px] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] outline-none"
            />
            <button
              type="submit"
              disabled={(!newComment.trim() && !selectedGif) || cooldown}
              className="w-10 h-10 rounded-full bg-[var(--md-sys-color-primary)] flex items-center justify-center text-[var(--md-sys-color-on-primary)] disabled:opacity-50 disabled:cursor-not-allowed transition-opacity flex-shrink-0 hover:opacity-90"
            >
              <span className="material-symbols-rounded text-[18px]">send</span>
            </button>
          </form>

          <div className="flex items-center justify-between mt-3 pt-3 border-t border-[var(--md-sys-color-outline-variant)]/50">
            <div className="flex items-center gap-3">
              <button 
                type="button"
                onClick={() => setShowGifPicker(!showGifPicker)}
                className={`p-1.5 rounded-md transition-colors ${showGifPicker || selectedGif ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]' : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)]'}`}
                title="Add GIF"
              >
                <span className="material-symbols-rounded text-[20px]">gif_box</span>
              </button>
              
              <label className="flex items-center gap-1.5 cursor-pointer group">
                <div className={`w-8 h-4 rounded-full relative transition-colors ${isSpoiler ? 'bg-[var(--md-sys-color-error)]' : 'bg-[var(--md-sys-color-surface-container-highest)] border border-[var(--md-sys-color-outline-variant)]'}`}>
                  <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all ${isSpoiler ? 'left-4' : 'left-1'}`} />
                </div>
                <input 
                  type="checkbox" 
                  checked={isSpoiler} 
                  onChange={(e) => setIsSpoiler(e.target.checked)}
                  className="sr-only"
                />
                <span className={`text-[12px] font-medium transition-colors ${isSpoiler ? 'text-[var(--md-sys-color-error)]' : 'text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-on-surface)]'}`}>
                  Spoilers
                </span>
              </label>
            </div>
          </div>

          {/* GIF Picker */}
          {showGifPicker && (
            <div className="absolute top-full left-0 w-full sm:w-[320px] mt-2 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] rounded-[var(--radius-xl)] shadow-sm p-3 z-50">
              <div className="flex justify-between items-center mb-2 pb-2 border-b border-[var(--md-sys-color-outline-variant)]/50">
                <span className="text-[12px] font-bold text-[var(--md-sys-color-on-surface-variant)]">Quick Reactions</span>
                <button type="button" aria-label="Close GIF picker" onClick={() => setShowGifPicker(false)} className="text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]">
                  <span className="material-symbols-rounded text-[16px]">close</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 h-48 overflow-y-auto hide-scrollbar">
                {REACTION_GIFS.map((gif, i) => (
                  <button 
                    key={i} 
                    type="button"
                    onClick={() => {
                      setSelectedGif(gif);
                      setShowGifPicker(false);
                    }}
                    className="relative aspect-video rounded-[var(--radius-md)] overflow-hidden border border-[var(--md-sys-color-outline-variant)]/50 hover:border-[var(--md-sys-color-primary)] transition-colors"
                  >
                    <Image src={gif} alt="GIF option" width={160} height={90} unoptimized className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-[var(--md-sys-color-surface-container)] rounded-[var(--radius-xl)] p-4 text-center mb-6 border border-[var(--md-sys-color-outline-variant)]">
          <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] font-medium">Log in to join the conversation.</p>
        </div>
      )}

      {/* Comments List */}
      <div className="space-y-4">
        {loading ? (
          <p className="text-center text-[var(--md-sys-color-on-surface-variant)] text-[14px] py-4">Loading comments...</p>
        ) : loadError ? (
          <div className="text-center py-4 flex flex-col items-center gap-2">
            <p className="text-[13px] text-[var(--md-sys-color-error)]">Could not load comments.</p>
            <button type="button" onClick={() => setReloadNonce((n) => n + 1)} className="min-h-11 px-4 rounded-full glass-tier-1 text-[13px] font-semibold">
              Retry
            </button>
          </div>
        ) : comments.filter((comment) => !comment.hidden && !isCommentHidden(comment.id, hiddenIds)).length === 0 ? (
          <p className="text-center text-[var(--md-sys-color-on-surface-variant)] text-[14px] py-4 bg-[var(--md-sys-color-surface-container)] rounded-[var(--radius-xl)]">Be the first to comment!</p>
        ) : (
          comments.filter((comment) => !comment.hidden && !isCommentHidden(comment.id, hiddenIds)).map(comment => (
            <CommentItem key={comment.id} comment={comment} onHidden={(id) => setHiddenIds((prev) => [...prev, id])} />
          ))
        )}
      </div>
    </div>
  );
}

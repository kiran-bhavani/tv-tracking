"use client";

import { useState, useEffect } from 'react';
import { doc, onSnapshot, runTransaction } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { Crown, Heart, User, Sparkles } from 'lucide-react';
import Image from 'next/image';
import { getImageUrl } from '@/lib/utils';

const EMOTIONS = [
  { id: 'mind_blown', label: 'Mind Blown', emoji: '😱' },
  { id: 'sad', label: 'Sad', emoji: '😭' },
  { id: 'hilarious', label: 'Hilarious', emoji: '😂' },
  { id: 'shocked', label: 'Shocked', emoji: '😡' },
  { id: 'boring', label: 'Boring', emoji: '😴' },
] as const;

interface EpisodeReactionsProps {
  showId: number;
  seasonNumber: number;
  episodeNumber: number;
  cast?: any[];
}

export default function EpisodeReactions({ showId, seasonNumber, episodeNumber, cast = [] }: EpisodeReactionsProps) {
  const { user } = useAuth();
  const docId = `${showId}_${seasonNumber}_${episodeNumber}`;

  const [reactionCounts, setReactionCounts] = useState<Record<string, number>>({});
  const [userReaction, setUserReaction] = useState<string | null>(null);

  const [characterVotes, setCharacterVotes] = useState<Record<string, number>>({});
  const [userCharVote, setUserCharVote] = useState<number | null>(null);

  // Public aggregate listeners
  useEffect(() => {
    const reactionRef = doc(db, 'episodeReactions', docId);
    const unsubReactions = onSnapshot(reactionRef, (snapshot) => {
      if (snapshot.exists()) {
        setReactionCounts(snapshot.data().counts || {});
      } else {
        setReactionCounts({});
      }
    }, () => {});

    const charRef = doc(db, 'characterVotes', docId);
    const unsubChar = onSnapshot(charRef, (snapshot) => {
      if (snapshot.exists()) {
        setCharacterVotes(snapshot.data().votes || {});
      } else {
        setCharacterVotes({});
      }
    }, () => {});

    return () => {
      unsubReactions();
      unsubChar();
    };
  }, [docId]);

  // Owner-scoped per-user vote listeners (matches strict votes/{uid} security rules)
  useEffect(() => {
    if (!user) {
      setUserReaction(null);
      setUserCharVote(null);
      return;
    }

    const userReactionRef = doc(db, 'episodeReactions', docId, 'votes', user.uid);
    const unsubUserReaction = onSnapshot(userReactionRef, (snapshot) => {
      if (snapshot.exists()) {
        setUserReaction(snapshot.data().emotion || null);
      } else {
        setUserReaction(null);
      }
    }, () => {});

    const userCharRef = doc(db, 'characterVotes', docId, 'votes', user.uid);
    const unsubUserChar = onSnapshot(userCharRef, (snapshot) => {
      if (snapshot.exists()) {
        const pid = snapshot.data().personId;
        setUserCharVote(typeof pid === 'number' ? pid : null);
      } else {
        setUserCharVote(null);
      }
    }, () => {});

    return () => {
      unsubUserReaction();
      unsubUserChar();
    };
  }, [docId, user]);

  const handleVoteEmotion = async (emotionId: string) => {
    if (!user) return;
    const reactionRef = doc(db, 'episodeReactions', docId);
    const userVoteRef = doc(db, 'episodeReactions', docId, 'votes', user.uid);
    const nowIso = new Date().toISOString();

    let nextReaction: string | null | undefined;
    try {
      await runTransaction(db, async (tx) => {
        const [aggSnap, voteSnap] = await Promise.all([tx.get(reactionRef), tx.get(userVoteRef)]);
        const oldCounts: Record<string, number> = aggSnap.exists() ? { ...(aggSnap.data().counts || {}) } : {};
        const prevEmotion: string | null = voteSnap.exists() ? (voteSnap.data().emotion || null) : null;

        if (prevEmotion === emotionId) {
          // Toggle off existing vote
          const nextCounts = { ...oldCounts };
          nextCounts[emotionId] = Math.max(0, (Number(nextCounts[emotionId]) || 0) - 1);
          tx.set(reactionRef, { counts: nextCounts, updatedAt: nowIso });
          tx.delete(userVoteRef);
          nextReaction = null;
          return;
        }

        const nextCounts = { ...oldCounts };
        nextCounts[emotionId] = (Number(nextCounts[emotionId]) || 0) + 1;
        if (prevEmotion && prevEmotion !== emotionId) {
          nextCounts[prevEmotion] = Math.max(0, (Number(nextCounts[prevEmotion]) || 0) - 1);
        }

        tx.set(reactionRef, { counts: nextCounts, updatedAt: nowIso });
        if (voteSnap.exists()) {
          tx.update(userVoteRef, { emotion: emotionId, userId: user.uid, updatedAt: nowIso });
        } else {
          tx.set(userVoteRef, { emotion: emotionId, userId: user.uid, createdAt: nowIso, updatedAt: nowIso });
        }
        nextReaction = emotionId;
      });
      if (nextReaction !== undefined) {
        setUserReaction(nextReaction);
      }
    } catch (err) {
      console.error("Failed to vote emotion", err);
    }
  };

  const handleVoteCharacter = async (personId: number) => {
    if (!user || !Number.isInteger(personId) || personId <= 0) return;
    const charRef = doc(db, 'characterVotes', docId);
    const userVoteRef = doc(db, 'characterVotes', docId, 'votes', user.uid);
    const nowIso = new Date().toISOString();

    let committedPersonId: number | null = null;
    try {
      await runTransaction(db, async (tx) => {
        const [aggSnap, voteSnap] = await Promise.all([tx.get(charRef), tx.get(userVoteRef)]);
        const oldVotes: Record<string, number> = aggSnap.exists() ? { ...(aggSnap.data().votes || {}) } : {};
        const prevPersonId: number | null = voteSnap.exists() && typeof voteSnap.data().personId === 'number'
          ? voteSnap.data().personId
          : null;

        if (prevPersonId === personId) return;

        const nextVotes = { ...oldVotes };
        const newKey = String(personId);
        nextVotes[newKey] = (Number(nextVotes[newKey]) || 0) + 1;
        if (prevPersonId !== null) {
          const prevKey = String(prevPersonId);
          if (prevKey in nextVotes) {
            nextVotes[prevKey] = Math.max(0, (Number(nextVotes[prevKey]) || 0) - 1);
          }
        }

        tx.set(charRef, { votes: nextVotes, updatedAt: nowIso });
        if (voteSnap.exists()) {
          tx.update(userVoteRef, { personId, userId: user.uid, updatedAt: nowIso });
        } else {
          tx.set(userVoteRef, { personId, userId: user.uid, createdAt: nowIso, updatedAt: nowIso });
        }
        committedPersonId = personId;
      });
      if (committedPersonId !== null) {
        setUserCharVote(committedPersonId);
      }
    } catch (err) {
      console.error("Failed to vote character", err);
    }
  };

  const totalEmotionVotes = Object.values(reactionCounts).reduce((a, b) => a + b, 0);

  let winningCharId: number | null = null;
  let maxCharVotes = 0;
  Object.entries(characterVotes).forEach(([id, votes]) => {
    if (votes > maxCharVotes) {
      maxCharVotes = votes;
      winningCharId = Number(id);
    }
  });

  const displayCast = cast.slice(0, 6);

  return (
    <div className="mt-6 pt-5 border-t border-border space-y-6">
      {/* 1. Emotion Reactions */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] mb-3 flex items-center gap-1.5">
          <Heart className="w-3.5 h-3.5 text-pink-500 fill-pink-500" /> How did this episode make you feel?
        </h3>

        <div className="grid grid-cols-5 gap-2">
          {EMOTIONS.map((emotion) => {
            const count = reactionCounts[emotion.id] || 0;
            const percent = totalEmotionVotes > 0 ? Math.round((count / totalEmotionVotes) * 100) : 0;
            const isSelected = userReaction === emotion.id;

            return (
              <button
                key={emotion.id}
                type="button"
                onClick={() => handleVoteEmotion(emotion.id)}
                disabled={!user}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl border transition-all relative overflow-hidden group ${
                  isSelected
                    ? 'bg-[var(--md-sys-color-primary)]/20 border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-surface)] shadow-md'
                    : 'bg-[var(--md-sys-color-surface-container-highest)]/30 border-border/50 text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-highest)] hover:border-border'
                } ${!user ? 'opacity-60 cursor-not-allowed' : ''}`}
                title={!user ? "Login to vote" : emotion.label}
              >
                {totalEmotionVotes > 0 && (
                  <div
                    className={`absolute bottom-0 left-0 right-0 transition-all duration-500 ${isSelected ? 'bg-[var(--md-sys-color-primary)]/20' : 'bg-[var(--bp-surface-subtle)]'}`}
                    style={{ height: `${percent}%` }}
                  />
                )}

                <span className="text-2xl z-10 transition-transform group-hover:scale-125 mb-1">{emotion.emoji}</span>
                <span className="text-[10px] font-bold tracking-tight z-10 line-clamp-1">{emotion.label}</span>
                {totalEmotionVotes > 0 && (
                  <span className="text-[10px] font-black z-10 text-[var(--md-sys-color-primary)] mt-0.5">{percent}%</span>
                )}
              </button>
            );
          })}
        </div>
        {!user && (
          <p className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] mt-1.5 text-center">Sign in to add your emotion reaction.</p>
        )}
      </div>

      {/* 2. Favorite Character / Episode MVP */}
      {displayCast.length > 0 && (
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] mb-3 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5 text-yellow-500 fill-yellow-500" /> Episode MVP (Favorite Character)
            </span>
            {maxCharVotes > 0 && (
              <span className="text-[10px] text-yellow-500 flex items-center gap-1 font-bold">
                <Sparkles className="w-3 h-3" /> Leading Vote
              </span>
            )}
          </h3>

          <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar snap-x">
            {displayCast.map((actor) => {
              const votes = characterVotes[String(actor.id)] || 0;
              const isSelected = userCharVote === actor.id;
              const isWinner = winningCharId === actor.id && maxCharVotes > 0;

              return (
                <button
                  key={actor.id}
                  type="button"
                  onClick={() => handleVoteCharacter(actor.id)}
                  disabled={!user}
                  className={`flex-shrink-0 w-24 flex flex-col items-center p-2 rounded-xl border text-center transition-all snap-start relative ${
                    isSelected
                      ? 'bg-[var(--md-sys-color-primary)]/15 border-[var(--md-sys-color-primary)] shadow-md'
                      : isWinner
                      ? 'bg-yellow-500/10 border-yellow-500/40'
                      : 'bg-[var(--md-sys-color-surface-container-highest)]/30 border-border/50 hover:bg-[var(--md-sys-color-surface-container-highest)]'
                  } ${!user ? 'opacity-70 cursor-not-allowed' : ''}`}
                >
                  {isWinner && (
                    <div className="absolute -top-2 -right-1 bg-yellow-500 text-black p-1 rounded-full shadow-md z-10">
                      <Crown className="w-3 h-3 fill-current" />
                    </div>
                  )}

                  <div className={`relative w-12 h-12 rounded-full overflow-hidden mb-1.5 border-2 ${isSelected ? 'border-[var(--md-sys-color-primary)]' : isWinner ? 'border-yellow-500' : 'border-transparent'} bg-zinc-800 flex items-center justify-center`}>
                    {actor.profile_path ? (
                      <Image
                        src={getImageUrl(actor.profile_path, 'w185')}
                        alt={actor.name}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    ) : (
                      <User className="w-5 h-5 text-[var(--md-sys-color-on-surface-variant)]" />
                    )}
                  </div>

                  <p className="text-[11px] font-bold text-[var(--md-sys-color-on-surface)] line-clamp-1 leading-tight">{actor.character || actor.name}</p>
                  <p className="text-[9px] text-[var(--md-sys-color-on-surface-variant)] line-clamp-1 mt-0.5">{actor.name}</p>
                  <span className={`text-[10px] font-black mt-1.5 px-2 py-0.5 rounded-full ${votes > 0 ? 'bg-[var(--md-sys-color-primary)]/20 text-[var(--md-sys-color-primary)]' : 'bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface-variant)]'}`}>
                    {votes} {votes === 1 ? 'vote' : 'votes'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

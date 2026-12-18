"use client";

import { useStore } from '@/store/useStore';
import { dedupeWatchedEpisodes, isWatchedNonSkipped } from '@/lib/utils';
import { Film, Tv, Edit3, Crown, Sparkles } from 'lucide-react';

export default function AchievementBadges() {
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const watchedMovies = useStore((state) => state.watchedMovies);
  const movieReviews = useStore((state) => state.movieReviews);
  const customLists = useStore((state) => state.customLists);

  let totalWatchedEpisodesCount = 0;

  Object.values(watchedEpisodes).forEach((epList) => {
    totalWatchedEpisodesCount += dedupeWatchedEpisodes(epList).filter(isWatchedNonSkipped).length;
  });

  const watchedMovieIds = Object.keys(watchedMovies || {}).map(Number);

  const BADGES = [
    {
      id: 'binge_master',
      title: 'Binge Master',
      description: 'Watched 100+ TV episodes',
      icon: Tv,
      unlocked: totalWatchedEpisodesCount >= 100,
      progress: `${totalWatchedEpisodesCount} / 100`,
      color: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/30',
    },
    {
      id: 'cinephile',
      title: 'Cinephile',
      description: 'Watched 10+ movies',
      icon: Film,
      unlocked: watchedMovieIds.length >= 10,
      progress: `${watchedMovieIds.length} / 10`,
      color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
    },
    {
      id: 'critic',
      title: 'Critic',
      description: 'Logged a movie review',
      icon: Edit3,
      unlocked: Object.keys(movieReviews).length >= 1,
      progress: `${Object.keys(movieReviews).length} / 1`,
      color: 'text-sky-600 dark:text-sky-400 bg-sky-500/10 border-sky-500/30',
    },
    {
      id: 'curator',
      title: 'Curator',
      description: 'Created a custom list',
      icon: Crown,
      unlocked: customLists.length >= 1,
      progress: `${customLists.length} / 1`,
      color: 'text-purple-600 dark:text-purple-400 bg-purple-500/10 border-purple-500/30',
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-display text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
        Milestones &amp; Badges
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {BADGES.map((badge) => {
          const Icon = badge.icon;
          return (
            <div
              key={badge.id}
              className={`p-4 rounded-xl glass-panel specular-card flex items-center gap-3.5 transition-all ${
                badge.unlocked ? 'opacity-100' : 'opacity-55 grayscale'
              }`}
            >
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center border flex-shrink-0 ${badge.color}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
                  {badge.title}
                </span>
                <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                  {badge.description}
                </span>
                <span className="font-mono-tech text-[10px] font-bold text-[var(--md-sys-color-primary)] mt-1">
                  {badge.progress}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

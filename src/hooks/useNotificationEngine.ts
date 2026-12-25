import { useEffect, useRef } from 'react';
import { useStore } from '@/store/useStore';
import { getUpcomingEpisodes } from '@/lib/tmdb-client';
import { findWatchedEpisode, getLocalIsoDate } from '@/lib/utils';

export function useNotificationEngine() {
  const hasRun = useRef(false);

  useEffect(() => {
    if (hasRun.current || typeof window === 'undefined') return;
    hasRun.current = true;

    let cancelled = false;
    const run = async () => {
      const persistApi = (useStore as unknown as { persist?: { hasHydrated?: () => boolean; onFinishHydration?: (cb: () => void) => () => void } }).persist;
      if (persistApi?.hasHydrated && !persistApi.hasHydrated()) {
        await new Promise<void>((resolve) => {
          const unsub = persistApi.onFinishHydration?.(() => resolve());
          window.setTimeout(() => {
            unsub?.();
            resolve();
          }, 4000);
        });
      }
      if (cancelled) return;

      const state = useStore.getState();
      const activeTvShows = Object.values(state.watchlist || {}).filter(
        (show) => show && show.type !== 'movie' && state.libraryStatuses?.[`tv:${show.id}`] !== 'dropped' && state.libraryStatuses?.[`tv:${show.id}`] !== 'on_hold'
      );

      if (activeTvShows.length === 0) return;

      const lastCheck = sessionStorage.getItem('lastNotificationCheck');
      const now = Date.now();
      if (lastCheck && now - Number(lastCheck) < 1000 * 60 * 60 * 4) {
        return;
      }

      try {
        const rawSchedule = await getUpcomingEpisodes(activeTvShows.map((s) => s.id));
        sessionStorage.setItem('lastNotificationCheck', String(now));

        const todayDate = new Date();
        const tomorrowDate = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() + 1);
        const todayIso = getLocalIsoDate(todayDate);
        const tomorrowIso = getLocalIsoDate(tomorrowDate);

        for (const item of rawSchedule || []) {
          const ep = item?.next_episode_to_air;
          if (!ep?.air_date) continue;

          const airIso = String(ep.air_date).slice(0, 10);
          if (airIso !== todayIso && airIso !== tomorrowIso) continue;

          const isWatched = Boolean(
            findWatchedEpisode(state.watchedEpisodes?.[item.showId], ep.season_number, ep.episode_number)
          );
          if (isWatched) continue;

          const timeLabel = airIso === todayIso ? 'today' : 'tomorrow';
          const notifId = `upcoming_${item.showId}_s${ep.season_number}e${ep.episode_number}`;

          state.addNotification({
            id: notifId,
            type: 'upcoming',
            title: `${item.showName} is airing ${timeLabel}!`,
            message: `Season ${ep.season_number} Episode ${ep.episode_number}${ep.name ? ` "${ep.name}"` : ''} drops ${timeLabel}.`,
            timestamp: new Date().toISOString(),
            read: false,
            targetUrl: `/show/${item.showId}`,
            iconBg: 'bg-[var(--md-sys-color-primary-container)]',
            iconColor: 'text-[var(--md-sys-color-primary)]',
          });
        }
      } catch (err) {
        console.error("Notification engine failed:", err);
      }
    };

    const timerId = window.setTimeout(() => {
      void run();
    }, 400);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      hasRun.current = false;
    };
  }, []);
}

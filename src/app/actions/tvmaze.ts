"use server";

import { headers } from 'next/headers';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { fetchTvmazeEpisode } from '@/lib/tvmaze';

export async function fetchTvmazeEpisodeAction(showName: string, season: number, episode: number) {
  try {
    const hdrs = await headers();
    const rl = checkRateLimit(`tvmaze:${getClientIp(hdrs)}`, 60, 60_000);
    if (!rl.allowed) return null;
  } catch {
    // Allow fallback outside request context
  }

  try {
    const data = await fetchTvmazeEpisode(showName, season, episode);
    if (data && data.summary) {
      return { overview: data.summary };
    }
    return null;
  } catch {
    return null;
  }
}

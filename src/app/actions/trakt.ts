"use server";

import { headers } from 'next/headers';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { fetchTraktDetails } from '@/lib/trakt';

export async function fetchTraktEpisodeAction(showTmdbId: number | string, seasonNumber: number, episodeNumber: number) {
  try {
    const hdrs = await headers();
    const rl = checkRateLimit(`trakt:${getClientIp(hdrs)}`, 60, 60_000);
    if (!rl.allowed) return null;
  } catch {
    // Allow fallback outside request context
  }

  try {
    const data = await fetchTraktDetails(showTmdbId, 'episode', seasonNumber, episodeNumber);
    if (data && data.overview) {
      return { overview: data.overview };
    }
    return null;
  } catch {
    return null;
  }
}

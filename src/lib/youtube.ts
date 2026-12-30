export const VIDEO_ID_RE = /^[a-zA-Z0-9_-]{6,20}$/;

export function formatIsoDuration(iso: string): string {
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return '';
  const h = Number(match[1] || 0);
  const m = Number(match[2] || 0);
  const s = Number(match[3] || 0);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function safeYouTubeHttpsUrl(url: unknown): string {
  if (typeof url !== 'string') return '';
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 1000);
    }
  } catch {
    // Reject malformed URLs
  }
  return '';
}

export interface YouTubeVideoMeta {
  durationIso: string;
  durationLabel: string;
  hasCaptions: boolean;
  isHd: boolean;
}

export async function fetchVideoDetailsMap(videoIds: string[], apiKey: string): Promise<Map<string, YouTubeVideoMeta>> {
  const metaMap = new Map<string, YouTubeVideoMeta>();
  const validIds = [...new Set(videoIds.filter((id) => VIDEO_ID_RE.test(id)))];

  // YouTube videos.list supports up to 50 IDs per call (1 quota unit each)
  for (let i = 0; i < validIds.length; i += 50) {
    const chunk = validIds.slice(i, i + 50);
    try {
      const url = new URL('https://www.googleapis.com/youtube/v3/videos');
      url.searchParams.set('part', 'contentDetails');
      url.searchParams.set('id', chunk.join(','));
      url.searchParams.set('key', apiKey);
      const res = await fetch(url.toString(), {
        signal: AbortSignal.timeout(5000),
        next: { revalidate: 86400 },
      });
      if (!res.ok) continue;
      const data = await res.json();
      for (const d of Array.isArray(data?.items) ? data.items : []) {
        if (typeof d?.id !== 'string') continue;
        const durationIso = typeof d?.contentDetails?.duration === 'string' ? d.contentDetails.duration : '';
        metaMap.set(d.id, {
          durationIso,
          durationLabel: durationIso ? formatIsoDuration(durationIso) : '',
          hasCaptions: d?.contentDetails?.caption === 'true',
          isHd: d?.contentDetails?.definition === 'hd',
        });
      }
    } catch {
      // Metadata lookup is best-effort
    }
  }

  return metaMap;
}

export async function fetchVideoDurations(videoIds: string[], apiKey: string): Promise<Map<string, string>> {
  const metaMap = await fetchVideoDetailsMap(videoIds, apiKey);
  const durationMap = new Map<string, string>();
  for (const [id, meta] of metaMap) {
    durationMap.set(id, meta.durationLabel);
  }
  return durationMap;
}

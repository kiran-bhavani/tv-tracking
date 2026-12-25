const titleCache = new Map<string, string>();

export async function resolveMediaTitle(mediaType: string | undefined, id: number, existing?: string) {
  if (existing && !/^Title #\d+$/.test(existing) && !/^Show #\d+$/.test(existing) && !/^Movie #\d+$/.test(existing)) {
    return existing;
  }
  if (!Number.isInteger(id) || id <= 0) return existing || `Title #${id}`;
  const type = mediaType === 'movie' ? 'movie' : 'tv';
  const key = `${type}:${id}`;
  if (titleCache.has(key)) return titleCache.get(key)!;
  try {
    const res = await fetch(`/api/tmdb?path=${encodeURIComponent(`/${type === 'movie' ? 'movie' : 'tv'}/${id}?language=en-US`)}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      const data = await res.json();
      const title = String(data?.title || data?.name || '').trim();
      if (title) {
        titleCache.set(key, title);
        return title;
      }
    }
  } catch {
    // Keep fallback title
  }
  return existing || `Title #${id}`;
}

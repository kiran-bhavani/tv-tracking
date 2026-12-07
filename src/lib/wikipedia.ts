// Server-side / Client-side Wikipedia API helper

export async function fetchWikipediaSummary(title: string, type: 'show' | 'movie' | 'episode' = 'show') {
  try {
    const encodedTitle = encodeURIComponent(title);
    const url = `https://en.wikipedia.org/w/api.php?action=query&redirects=1&prop=extracts&exintro=1&explaintext=1&titles=${encodedTitle}&format=json&origin=*`;

    let res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    let data = await res.json();
    let pages = data?.query?.pages;
    let pageId = Object.keys(pages || {})[0];

    // If not found or missing, try media-specific disambiguation
    if (!pageId || pageId === '-1' || !pages[pageId].extract) {
      const suffix = type === 'movie' ? ' (film)' : ' (TV series)';
      const fallbackUrl = `https://en.wikipedia.org/w/api.php?action=query&redirects=1&prop=extracts&exintro=1&explaintext=1&titles=${encodeURIComponent(title + suffix)}&format=json&origin=*`;
      res = await fetch(fallbackUrl, { signal: AbortSignal.timeout(6000) });
      if (res.ok) {
        data = await res.json();
        pages = data?.query?.pages;
        pageId = Object.keys(pages || {})[0];
      }
    }

    if (pageId && pageId !== '-1' && pages[pageId].extract) {
      return pages[pageId].extract.split('\n')[0];
    }

    return null;
  } catch (error) {
    console.error("Wikipedia API Error:", error);
    return null;
  }
}

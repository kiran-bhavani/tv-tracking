export type YouTubeLinkMode = 'any' | 'sub' | 'dub';

export interface LanguagePreset {
  code: string;
  label: string;
  queryTerm: string;
  aliases: string[];
}

export const LANGUAGE_PRESETS: LanguagePreset[] = [
  { code: 'original', label: 'Original', queryTerm: '', aliases: [] },
  { code: 'en', label: 'English', queryTerm: 'english', aliases: ['english', 'eng'] },
  { code: 'hi', label: 'Hindi', queryTerm: 'hindi', aliases: ['hindi', 'hin', 'हिन्दी'] },
  { code: 'ur', label: 'Urdu', queryTerm: 'urdu', aliases: ['urdu', 'اردو'] },
  { code: 'ta', label: 'Tamil', queryTerm: 'tamil', aliases: ['tamil', 'தமிழ்'] },
  { code: 'te', label: 'Telugu', queryTerm: 'telugu', aliases: ['telugu', 'తెలుగు'] },
  { code: 'tr', label: 'Turkish', queryTerm: 'turkish', aliases: ['turkish', 'türkçe', 'turkce'] },
  { code: 'ko', label: 'Korean', queryTerm: 'korean', aliases: ['korean', '한국어'] },
  { code: 'ja', label: 'Japanese', queryTerm: 'japanese', aliases: ['japanese', 'anime'] },
  { code: 'es', label: 'Spanish', queryTerm: 'spanish', aliases: ['spanish', 'español', 'espanol', 'latino'] },
];

export const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  hi: 'Hindi',
  ur: 'Urdu',
  ta: 'Tamil',
  te: 'Telugu',
  tr: 'Turkish',
  ko: 'Korean',
  ja: 'Japanese',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  it: 'Italian',
  pt: 'Portuguese',
  zh: 'Chinese',
  ar: 'Arabic',
  ru: 'Russian',
  th: 'Thai',
};

export function getLanguageLabel(code?: string): string {
  if (!code) return 'Original';
  return LANGUAGE_LABELS[code.toLowerCase()] || code.toUpperCase();
}

export function buildYouTubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
}

export function buildYouTubePlaylistUrl(playlistId: string): string {
  return `https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`;
}

export function buildYouTubeSearchUrl(query: string): string {
  const url = new URL('https://www.youtube.com/results');
  url.searchParams.set('search_query', query.trim().slice(0, 140));
  return url.toString();
}

export function parseIsoDurationSeconds(iso?: string): number {
  if (!iso || typeof iso !== 'string') return 0;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const h = Number(match[1] || 0);
  const m = Number(match[2] || 0);
  const s = Number(match[3] || 0);
  return h * 3600 + m * 60 + s;
}

export function formatSecondsToDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '';
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = Math.floor(totalSeconds % 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}:${String(s).padStart(2, '0')}`;
  return `0:${String(s).padStart(2, '0')}`;
}

export function buildYouTubeSearchQuery(input: {
  title: string;
  originalTitle?: string;
  year?: string;
  mediaType: 'tv' | 'movie';
  language: string;
  originalLanguage?: string;
  mode: YouTubeLinkMode;
}): string {
  const baseTitle = input.title.trim().slice(0, 80);
  const parts: string[] = [baseTitle];

  if (input.mediaType === 'movie') {
    if (input.year && /^\d{4}$/.test(input.year)) parts.push(input.year);
    parts.push('full movie');
  } else {
    parts.push('full episodes');
  }

  const targetLang =
    input.language && input.language !== 'original'
      ? LANGUAGE_PRESETS.find((p) => p.code === input.language)?.queryTerm || ''
      : '';

  if (targetLang) {
    parts.push(targetLang);
  } else if (
    input.language === 'original' &&
    input.originalLanguage &&
    input.originalLanguage !== 'en' &&
    input.originalTitle &&
    input.originalTitle.toLowerCase() !== baseTitle.toLowerCase()
  ) {
    parts.push(input.originalTitle.trim().slice(0, 40));
  }

  if (input.mode === 'dub') {
    parts.push('dubbed');
  } else if (input.mode === 'sub') {
    parts.push('english subtitles');
  }

  return parts.join(' ').replace(/\s+/g, ' ').trim().slice(0, 140);
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function titleMatchScore(candidateText: string, title: string, originalTitle?: string): number {
  const normCand = normalize(candidateText);
  const titles = [title, originalTitle].filter((t): t is string => Boolean(t && t.trim()));
  let best = 0;

  for (const t of titles) {
    const normT = normalize(t);
    if (!normT) continue;
    if (normCand.includes(normT)) {
      best = Math.max(best, 40);
      continue;
    }
    const tokens = normT.split(' ').filter((w) => w.length >= 2);
    if (tokens.length > 0) {
      const hits = tokens.filter((w) => normCand.includes(w)).length;
      best = Math.max(best, Math.round((hits / tokens.length) * 32));
    }
  }
  return best;
}

function languageMatchScore(candidateText: string, language: string, mode: YouTubeLinkMode): { score: number; label?: string } {
  const lower = candidateText.toLowerCase();
  let score = 0;
  let label: string | undefined;

  if (language !== 'original') {
    const preset = LANGUAGE_PRESETS.find((p) => p.code === language);
    if (preset && preset.aliases.some((alias) => lower.includes(alias))) {
      score += 22;
      label = preset.label;
    }
  }

  if (mode === 'dub' && /(dub|dubbed)/.test(lower)) {
    score += 12;
    label = label ? `${label} Dub` : 'Dubbed';
  }
  if (mode === 'sub' && /(eng sub|english sub|subtitle|subtitled|cc)/.test(lower)) {
    score += 12;
    label = label ? `${label} Sub` : 'Eng Sub';
  }

  return { score, label };
}

export function scoreMovieCandidate(input: {
  candidateTitle: string;
  candidateDescription?: string;
  durationSeconds: number;
  hasCaptions: boolean;
  isHd: boolean;
  title: string;
  originalTitle?: string;
  year?: string;
  runtimeMinutes?: number;
  language: string;
  mode: YouTubeLinkMode;
}): { accepted: boolean; score: number; reason: string } {
  const minSeconds = input.runtimeMinutes && input.runtimeMinutes > 0
    ? Math.max(45 * 60, Math.round(input.runtimeMinutes * 60 * 0.7))
    : 45 * 60;

  if (input.durationSeconds < minSeconds) {
    return { accepted: false, score: 0, reason: 'Too short (likely clip or trailer)' };
  }

  const combined = `${input.candidateTitle} ${input.candidateDescription || ''}`;
  let score = titleMatchScore(combined, input.title, input.originalTitle);
  const reasons: string[] = [];

  if (/\b(trailer|teaser|review|explained|ending explained|reaction|breakdown)\b/i.test(input.candidateTitle)) {
    score -= 30;
  }
  if (/full\s*movie/i.test(input.candidateTitle)) {
    score += 15;
    reasons.push('Full movie');
  }
  if (input.year && combined.includes(input.year)) {
    score += 10;
    reasons.push(input.year);
  }

  const lang = languageMatchScore(combined, input.language, input.mode);
  score += lang.score;
  if (lang.label) reasons.push(lang.label);

  if (input.hasCaptions) {
    score += input.mode === 'sub' ? 20 : 8;
    reasons.push('CC');
  }
  if (input.isHd) {
    score += 6;
    reasons.push('HD');
  }

  return {
    accepted: score >= 20,
    score: Math.max(0, score),
    reason: reasons.join(' · ') || 'Duration verified',
  };
}

export function scorePlaylistCandidate(input: {
  candidateTitle: string;
  candidateDescription?: string;
  itemCount: number;
  title: string;
  originalTitle?: string;
  episodeCount?: number;
  averageRuntimeMinutes?: number;
  language: string;
  mode: YouTubeLinkMode;
}): { accepted: boolean; score: number; reason: string } {
  const minItems = input.episodeCount && input.episodeCount > 0 && input.episodeCount < 3 ? 1 : 3;
  if (input.itemCount < minItems) {
    return { accepted: false, score: 0, reason: 'Too few videos in playlist' };
  }

  const combined = `${input.candidateTitle} ${input.candidateDescription || ''}`;
  let score = titleMatchScore(combined, input.title, input.originalTitle);
  const reasons: string[] = [];

  if (/full\s*episodes?|all\s*episodes?|complete|season/i.test(input.candidateTitle)) {
    score += 12;
  }

  const lang = languageMatchScore(combined, input.language, input.mode);
  score += lang.score;
  if (lang.label) reasons.push(lang.label);

  if (input.episodeCount && input.episodeCount > 0) {
    const ratio = input.itemCount / input.episodeCount;
    // Standard 1:1 playlist match
    if (ratio >= 0.7 && ratio <= 1.35) {
      score += 22;
      reasons.push(`~${input.itemCount} eps`);
    } else if (
      // Long-episode shows (e.g. Turkish 2h+ dizi) are often split into 2x-3.5x dubbed episodes on YouTube
      (input.averageRuntimeMinutes && input.averageRuntimeMinutes >= 85 && ratio >= 1.7 && ratio <= 3.8) ||
      (ratio >= 1.7 && ratio <= 2.3)
    ) {
      score += 18;
      reasons.push(`Split/Dubbed cut (${input.itemCount} videos)`);
    } else if (ratio >= 0.4) {
      score += 10;
      reasons.push(`${input.itemCount} videos`);
    }
  } else {
    reasons.push(`${input.itemCount} videos`);
  }

  return {
    accepted: score >= 18,
    score: Math.max(0, score),
    reason: reasons.join(' · ') || 'Playlist match',
  };
}

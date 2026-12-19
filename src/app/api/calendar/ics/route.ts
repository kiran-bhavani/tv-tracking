import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const CANONICAL_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://bingepulse.vercel.app').replace(/\/+$/, '');
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

async function fetchLightweightShow(id: number, token: string) {
  const res = await fetch(`https://api.themoviedb.org/3/tv/${id}?language=en-US`, {
    headers: {
      accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    signal: AbortSignal.timeout(4500),
    next: { revalidate: 21600 },
  });
  if (!res.ok) return null;
  return res.json();
}

function escapeIcs(text: string): string {
  return String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function toIcsDate(isoDate: string): string | null {
  const clean = String(isoDate || '').slice(0, 10);
  if (!ISO_DATE_RE.test(clean)) return null;
  return clean.replace(/-/g, '');
}

export async function GET(request: NextRequest) {
  const rl = checkRateLimit(`ics:${getClientIp(request.headers)}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } });
  }

  const token = process.env.TMDB_API_TOKEN || '';
  if (!token) {
    return NextResponse.json({ error: 'Calendar service unavailable' }, { status: 503 });
  }

  const showsParam = request.nextUrl.searchParams.get('shows') || '';
  const rawAlarm = Number(request.nextUrl.searchParams.get('alarm') ?? 30);
  const alarmMinutes = Number.isFinite(rawAlarm) ? Math.floor(Math.min(1440, Math.max(0, rawAlarm))) : 30;

  const ids = Array.from(
    new Set(
      showsParam
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0 && n < 100_000_000)
    )
  ).slice(0, 40);

  const events: string[] = [];
  const settled = await Promise.allSettled(ids.map((id) => fetchLightweightShow(id, token)));
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

  for (const res of settled) {
    if (res.status !== 'fulfilled' || !res.value?.next_episode_to_air) continue;
    const show = res.value;
    const ep = show.next_episode_to_air;
    const dtStart = toIcsDate(ep?.air_date);
    if (!dtStart) continue;

    const summary = `${show.name} S${ep.season_number}E${ep.episode_number}${ep.name ? ` - ${ep.name}` : ''}`;
    const alarmBlock =
      alarmMinutes > 0
        ? [
            'BEGIN:VALARM',
            'ACTION:DISPLAY',
            `DESCRIPTION:${escapeIcs(summary)}`,
            `TRIGGER:-PT${alarmMinutes}M`,
            'END:VALARM',
          ]
        : [];
    events.push(
      [
        'BEGIN:VEVENT',
        `UID:bingepulse-${show.id}-s${ep.season_number}e${ep.episode_number}@bingepulse.app`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${dtStart}`,
        `SUMMARY:${escapeIcs(summary)}`,
        `DESCRIPTION:${escapeIcs(ep.overview || `New episode of ${show.name}`)}`,
        `URL:${CANONICAL_SITE_URL}/show/${show.id}`,
        ...alarmBlock,
        'END:VEVENT',
      ].join('\r\n')
    );
  }

  const icsBody = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BingePulse//Episode Schedule//EN',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:BingePulse Episode Schedule',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');

  return new NextResponse(icsBody, {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'attachment; filename="bingepulse-schedule.ics"',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200',
    },
  });
}

import { NextRequest, NextResponse } from 'next/server';
import { getShowDetails } from '@/lib/tmdb';

function escapeIcs(text: string): string {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function toIcsDate(isoDate: string): string {
  return isoDate.replace(/-/g, '').slice(0, 8);
}

export async function GET(request: NextRequest) {
  const showsParam = request.nextUrl.searchParams.get('shows') || '';
  const ids = showsParam
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 40);

  const events: string[] = [];

  const settled = await Promise.allSettled(ids.map((id) => getShowDetails(id)));
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

  for (const res of settled) {
    if (res.status !== 'fulfilled' || !res.value?.next_episode_to_air) continue;
    const show = res.value;
    const ep = show.next_episode_to_air;
    if (!ep?.air_date) continue;

    const dtStart = toIcsDate(ep.air_date);
    const summary = `${show.name} S${ep.season_number}E${ep.episode_number}${ep.name ? ` - ${ep.name}` : ''}`;
    events.push(
      [
        'BEGIN:VEVENT',
        `UID:bingepulse-${show.id}-s${ep.season_number}e${ep.episode_number}@bingepulse.app`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${dtStart}`,
        `SUMMARY:${escapeIcs(summary)}`,
        `DESCRIPTION:${escapeIcs(ep.overview || `New episode of ${show.name}`)}`,
        `URL:https://bingepulse.vercel.app/show/${show.id}`,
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
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200',
    },
  });
}

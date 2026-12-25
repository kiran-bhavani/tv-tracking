import { NextRequest, NextResponse } from 'next/server';
import { verifyFirebaseIdToken } from '@/lib/firebase-server-auth';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

function allowedRedirect(redirectUri: string, request: NextRequest) {
  const origin = request.nextUrl.origin;
  const site = process.env.NEXT_PUBLIC_SITE_URL || 'https://bingepulse.vercel.app';
  const allowed = new Set([
    `${origin}/trakt/callback`,
    `${site.replace(/\/$/, '')}/trakt/callback`,
    'https://bingepulse.vercel.app/trakt/callback',
    'http://localhost:3000/trakt/callback',
  ]);
  return allowed.has(redirectUri);
}

export async function POST(request: NextRequest) {
  const rl = checkRateLimit(`trakt-exchange:${getClientIp(request.headers)}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const clientId = process.env.TRAKT_CLIENT_ID;
  const clientSecret = process.env.TRAKT_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.json({ error: 'Trakt is not configured' }, { status: 503 });
  }

  const authHeader = request.headers.get('authorization') || '';
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const uid = await verifyFirebaseIdToken(idToken);
  if (!uid) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const code = typeof body.code === 'string' ? body.code.trim() : '';
  const redirectUri = typeof body.redirectUri === 'string' ? body.redirectUri.trim() : '';
  const state = typeof body.state === 'string' ? body.state.trim() : '';
  const expectedState = typeof body.expectedState === 'string' ? body.expectedState.trim() : '';
  if (!code || code.length > 512 || !allowedRedirect(redirectUri, request)) {
    return NextResponse.json({ error: 'Invalid OAuth payload' }, { status: 400 });
  }
  if (!state || state.length < 16 || state !== expectedState) {
    return NextResponse.json({ error: 'Invalid OAuth state' }, { status: 400 });
  }

  try {
    const tokenRes = await fetch('https://api.trakt.tv/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!tokenRes.ok) {
      return NextResponse.json({ error: 'Trakt authorization failed' }, { status: 400 });
    }
    const tokens = await tokenRes.json();
    const meRes = await fetch('https://api.trakt.tv/users/me', {
      headers: {
        Authorization: `Bearer ${tokens.access_token}`,
        'trakt-api-version': '2',
        'trakt-api-key': clientId,
      },
      signal: AbortSignal.timeout(6000),
    });
    const me = meRes.ok ? await meRes.json() : {};
    return NextResponse.json({
      username: String(me.username || me.name || '').slice(0, 120),
    });
  } catch {
    return NextResponse.json({ error: 'Trakt is unavailable' }, { status: 502 });
  }
}

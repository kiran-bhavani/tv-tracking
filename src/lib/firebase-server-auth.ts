import crypto from 'node:crypto';

/**
 * Lightweight server-side Firebase ID token verification using the Identity Toolkit lookup API.
 * Uses hashed cache keys and enforces email verification for password-based accounts.
 */

interface VerifiedEntry {
  uid: string;
  expiresAt: number;
}

const TOKEN_CACHE = new Map<string, VerifiedEntry>();
const MAX_CACHE_SIZE = 200;
const CACHE_TTL_MS = 60_000;

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function getJwtExpMs(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as { exp?: number };
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export async function verifyFirebaseIdToken(idToken?: string | null): Promise<string | null> {
  if (!idToken || typeof idToken !== 'string') return null;
  const trimmed = idToken.trim();
  if (trimmed.length < 20 || trimmed.length > 4096) return null;

  const now = Date.now();
  const expMs = getJwtExpMs(trimmed);
  if (expMs !== null && expMs <= now) return null;

  const cacheKey = hashToken(trimmed);
  const cached = TOKEN_CACHE.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.uid;
  }
  if (cached) TOKEN_CACHE.delete(cacheKey);

  const apiKey = process.env.FIREBASE_API_KEY || process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: trimmed }),
        signal: AbortSignal.timeout(5000),
        cache: 'no-store',
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{
        localId?: string;
        disabled?: boolean;
        emailVerified?: boolean;
        providerUserInfo?: Array<{ providerId?: string }>;
      }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || user.disabled) return null;

    // Reject anonymous accounts (no linked auth provider) to match firestore.rules
    if (!Array.isArray(user.providerUserInfo) || user.providerUserInfo.length === 0) {
      return null;
    }

    const usesPassword = user.providerUserInfo.some((p) => p.providerId === 'password');
    if (usesPassword && !user.emailVerified) {
      return null;
    }

    // Prune expired entries before adding when near cap
    if (TOKEN_CACHE.size >= MAX_CACHE_SIZE) {
      for (const [k, v] of TOKEN_CACHE) {
        if (v.expiresAt <= now) TOKEN_CACHE.delete(k);
      }
      if (TOKEN_CACHE.size >= MAX_CACHE_SIZE) {
        const firstKey = TOKEN_CACHE.keys().next().value;
        if (firstKey) TOKEN_CACHE.delete(firstKey);
      }
    }

    const ttlEnd = expMs !== null ? Math.min(now + CACHE_TTL_MS, expMs) : now + CACHE_TTL_MS;
    TOKEN_CACHE.set(cacheKey, { uid: user.localId, expiresAt: ttlEnd });
    return user.localId;
  } catch {
    return null;
  }
}

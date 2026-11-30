/**
 * Lightweight server-side Firebase ID token verification using the Identity Toolkit lookup API.
 * Uses only the public Firebase Web API key — no Firebase Admin service account secret required.
 */

interface VerifiedEntry {
    uid: string;
    expiresAt: number;
}

const TOKEN_CACHE = new Map<string, VerifiedEntry>();
const MAX_CACHE_SIZE = 200;
const CACHE_TTL_MS = 60_000;

export async function verifyFirebaseIdToken(idToken?: string | null): Promise<string | null> {
    if (!idToken || typeof idToken !== 'string') return null;
    const trimmed = idToken.trim();
    if (trimmed.length < 20 || trimmed.length > 4096) return null;

    const cached = TOKEN_CACHE.get(trimmed);
    const now = Date.now();
    if (cached && cached.expiresAt > now) {
        return cached.uid;
    }

    const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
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
        const data = (await res.json()) as { users?: Array<{ localId?: string; disabled?: boolean }> };
        const user = data.users?.[0];
        if (!user?.localId || user.disabled) return null;

        if (TOKEN_CACHE.size >= MAX_CACHE_SIZE) {
            const firstKey = TOKEN_CACHE.keys().next().value;
            if (firstKey) TOKEN_CACHE.delete(firstKey);
        }
        TOKEN_CACHE.set(trimmed, { uid: user.localId, expiresAt: now + CACHE_TTL_MS });
        return user.localId;
    } catch {
        return null;
    }
}

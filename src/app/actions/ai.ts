"use server";

import { GoogleGenAI } from '@google/genai';
import { unstable_cache } from 'next/cache';
import { fetchWikipediaSummary } from '@/lib/wikipedia';
import { verifyFirebaseIdToken } from '@/lib/firebase-server-auth';

function sanitizeTitle(raw: string): string {
  return String(raw || '').trim().slice(0, 120);
}

const getCachedAiOverview = unstable_cache(
  async (type: 'show' | 'movie' | 'episode', safeTitle: string, seasonKey: string, episodeKey: string) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return null;

    const ai = new GoogleGenAI({ apiKey });
    const prompt =
      type === 'episode' && seasonKey !== '' && episodeKey !== ''
        ? `Write a detailed synopsis for Season ${seasonKey}, Episode ${episodeKey} of the TV show "${safeTitle}". It is okay to include spoilers. Just return the synopsis text, no conversational filler or quotes.`
        : `Write a comprehensive, engaging overview for the ${type === 'movie' ? 'movie' : 'TV show'} "${safeTitle}". Just return the overview text, no conversational filler or quotes.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: prompt,
    });
    const text = response.text?.trim() || '';
    return text || null;
  },
  ['bingepulse-ai-overview-v1'],
  { revalidate: 86400 }
);

const getCachedAiTrivia = unstable_cache(
  async (safeTitle: string, type: 'show' | 'movie') => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return null;

    const ai = new GoogleGenAI({ apiKey });
    const mediaType = type === 'movie' ? 'movie' : 'TV show';
    const prompt = `Give me 2 fascinating, real, verified behind-the-scenes trivia facts about the ${mediaType} "${safeTitle}". Return ONLY a JSON array of 2 strings like: ["Fact 1", "Fact 2"]. Do not include markdown codeblocks or extra text.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: prompt,
    });
    const text = response.text?.trim() || '';
    const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
    const facts = JSON.parse(cleanText);
    if (Array.isArray(facts) && facts.length > 0) {
      return facts.slice(0, 4).map((f) => String(f));
    }
    return null;
  },
  ['bingepulse-ai-trivia-v1'],
  { revalidate: 86400 }
);

export async function generateOverviewAction(
  type: 'show' | 'movie' | 'episode',
  title: string,
  season?: number,
  episode?: number,
  idToken?: string | null
) {
  const safeTitle = sanitizeTitle(title);
  if (!safeTitle) {
    return { source: 'error', overview: 'Title is required.' };
  }

  // 1. Free Wikipedia lookup first for shows and movies (available to everyone)
  if (type === 'show' || type === 'movie') {
    const wiki = await fetchWikipediaSummary(safeTitle, type);
    if (wiki && wiki.length > 20) {
      return { source: 'wikipedia', overview: wiki };
    }
  }

  // 2. Require authenticated user before consuming Gemini quota
  const uid = await verifyFirebaseIdToken(idToken);
  if (!uid) {
    return { source: 'auth_required', overview: 'Sign in to generate an AI overview.' };
  }

  if (!process.env.GEMINI_API_KEY) {
    console.warn("GEMINI_API_KEY is not defined in environment variables.");
    return { source: 'error', overview: 'AI summaries are currently unavailable.' };
  }

  const seasonKey = season !== undefined && Number.isInteger(season) && season >= 0 ? String(season) : '';
  const episodeKey = episode !== undefined && Number.isInteger(episode) && episode >= 0 ? String(episode) : '';

  try {
    const text = await getCachedAiOverview(type, safeTitle, seasonKey, episodeKey);
    if (text) {
      return { source: 'ai', overview: text };
    }
    return null;
  } catch (error) {
    console.error("AI Generation error:", error);
    return { source: 'error', overview: 'Unable to generate overview right now.' };
  }
}

export async function generateTriviaAction(
  title: string,
  type: 'show' | 'movie',
  idToken?: string | null
): Promise<{ facts: string[] | null; requiresAuth?: boolean; error?: string }> {
  const safeTitle = sanitizeTitle(title);
  if (!safeTitle) {
    return { facts: null, error: 'Missing title' };
  }

  const uid = await verifyFirebaseIdToken(idToken);
  if (!uid) {
    return { facts: null, requiresAuth: true };
  }

  if (!process.env.GEMINI_API_KEY) {
    console.warn("GEMINI_API_KEY is not defined in environment variables.");
    return { facts: null, error: 'AI trivia is not configured.' };
  }

  try {
    const facts = await getCachedAiTrivia(safeTitle, type);
    return { facts };
  } catch (error) {
    console.error("Trivia AI Generation error:", error);
    return { facts: null, error: 'Unable to load trivia right now.' };
  }
}

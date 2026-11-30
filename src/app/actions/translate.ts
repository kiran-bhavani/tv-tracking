"use server";

import { GoogleGenAI } from '@google/genai';
import { unstable_cache } from 'next/cache';
import { verifyFirebaseIdToken } from '@/lib/firebase-server-auth';

const getCachedTranslation = unstable_cache(
  async (safeText: string) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("Gemini API key is not configured.");
    }
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: `Translate the following TV show or movie description into English. Ensure the tone remains engaging and natural. If it is already in English, simply return the original text. Do not include any conversational filler or quotes around it, just the translation:\n\n${safeText}`,
    });
    return response.text?.trim() || "";
  },
  ['bingepulse-ai-translate-v1'],
  { revalidate: 86400 }
);

export async function translateText(text: string, idToken?: string | null) {
  const safeText = String(text || '').trim().slice(0, 2500);
  if (!safeText) return "";

  const uid = await verifyFirebaseIdToken(idToken);
  if (!uid) {
    throw new Error("Please sign in to translate descriptions.");
  }

  if (!process.env.GEMINI_API_KEY) {
    throw new Error("Translation is currently unavailable.");
  }

  try {
    return await getCachedTranslation(safeText);
  } catch (error) {
    console.error("Translation error:", error);
    throw new Error("Failed to translate text.");
  }
}

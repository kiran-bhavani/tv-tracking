"use client";

import { useState } from 'react';
import { Languages, Loader2 } from 'lucide-react';
import { translateText } from '@/app/actions/translate';
import { auth } from '@/lib/firebase';

export default function TranslateButton({ text, onTranslate }: { text: string; onTranslate: (translated: string) => void }) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleTranslate = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const idToken = await auth.currentUser?.getIdToken().catch(() => null);
      if (!idToken) {
        setErrorMsg("Sign in to translate");
        return;
      }
      const result = await translateText(text, idToken);
      if (result.error) {
        setErrorMsg(result.error);
        return;
      }
      if (result.text) {
        onTranslate(result.text);
      }
    } catch {
      setErrorMsg("Translation failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleTranslate}
      disabled={loading}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 mt-3 text-xs font-bold bg-[var(--md-sys-color-primary)]/10 text-[var(--md-sys-color-primary)] rounded-full hover:bg-[var(--md-sys-color-primary)]/20 transition-colors disabled:opacity-50"
    >
      {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Languages className="w-3.5 h-3.5" />}
      {loading ? "Translating..." : errorMsg ? `${errorMsg} — Retry` : "Translate to English"}
    </button>
  );
}

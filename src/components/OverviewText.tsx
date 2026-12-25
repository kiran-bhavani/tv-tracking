"use client";

import { useState, useEffect } from 'react';
import { Sparkles, Loader2, BookOpen } from 'lucide-react';
import TranslateButton from './TranslateButton';
import { generateOverviewAction } from '@/app/actions/ai';
import { showAppToast } from './ui/ToastProvider';

export default function OverviewText({ 
  initialText, 
  language,
  type,
  title,
  season,
  episode
}: { 
  initialText: string; 
  language: string;
  type?: 'show' | 'movie' | 'episode';
  title?: string;
  season?: number;
  episode?: number;
}) {
  const [text, setText] = useState(initialText);
  const [translated, setTranslated] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generatedSource, setGeneratedSource] = useState<'wikipedia' | 'ai' | null>(null);

  useEffect(() => {
    setText(initialText);
    setTranslated(false);
    setGeneratedSource(null);
  }, [initialText]);

  // If there's no text, or it's already english, or we already translated it, don't show the button
  const showTranslate = text && text.length > 10 && language !== 'en' && !translated;
  
  // If there's absolutely no text, we show the Generate button
  const needsGeneration = (!text || text.length < 10) && title && type;

  const handleGenerate = async () => {
    if (!type || !title) return;
    setGenerating(true);
    try {
      const { auth } = await import('@/lib/firebase');
      const idToken = await auth.currentUser?.getIdToken().catch(() => null);
      const data = await generateOverviewAction(type, title, season, episode, idToken);
      if (data?.source === 'auth_required') {
        showAppToast('Sign in to generate an AI overview.', 'info');
      } else if (data && data.overview) {
        setText(data.overview);
        setGeneratedSource(data.source as 'wikipedia' | 'ai');
      } else {
        showAppToast("Couldn't generate an overview right now. Try again later.", 'error');
      }
    } catch (e) {
      console.error(e);
      showAppToast('An error occurred while generating the overview.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="px-4 mt-8">
      <h3 className="font-display text-lg font-bold text-[var(--md-sys-color-on-surface)] mb-2 flex items-center gap-2">
        Overview
        {generatedSource === 'ai' && <span className="text-[10px] bg-[var(--md-sys-color-primary)]/20 text-[var(--md-sys-color-primary)] px-1.5 py-0.5 rounded flex items-center gap-1"><Sparkles className="w-3 h-3"/> AI Generated</span>}
        {generatedSource === 'wikipedia' && <span className="text-[10px] bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded flex items-center gap-1"><BookOpen className="w-3 h-3"/> Wikipedia</span>}
      </h3>
      
      {needsGeneration ? (
        <div className="bg-[var(--md-sys-color-surface-container-highest)]/30 border border-border rounded-xl p-4 flex flex-col items-center text-center gap-3 mt-2">
          <p className="text-sm text-[var(--md-sys-color-on-surface-variant)]">No description available for this title.</p>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold text-sm px-4 py-2 rounded-full flex items-center gap-2 hover:bg-[var(--md-sys-color-primary)]/90 transition-colors disabled:opacity-50"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {generating ? "Searching the web & AI..." : "Generate Overview"}
          </button>
        </div>
      ) : (
        <>
          <p className="text-[var(--md-sys-color-on-surface-variant)] text-sm leading-relaxed whitespace-pre-wrap">
            {text || "No overview available."}
          </p>
          {showTranslate && (
            <TranslateButton text={text} onTranslate={(t) => {
              setText(t);
              setTranslated(true);
            }} />
          )}
        </>
      )}
    </div>
  );
}

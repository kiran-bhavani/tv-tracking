"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';
import { auth } from '@/lib/firebase';
import { getPopularShows, getShowDetails } from '@/lib/tmdb-client';
import { getImageUrl } from '@/lib/utils';
import Image from 'next/image';
import { Check, Loader2, ArrowRight, ArrowLeft, Sparkles, Globe, Star, Tv } from 'lucide-react';
import { useStore } from '@/store/useStore';
import BrandMark from '@/components/BrandMark';

const AVATARS = [
  { url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Felix&backgroundColor=b6e3f4", label: "Felix" },
  { url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Aneka&backgroundColor=ffdfbf", label: "Aneka" },
  { url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Molly&backgroundColor=c0aede", label: "Molly" },
  { url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Bandit&backgroundColor=d1d4f9", label: "Bandit" },
  { url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Jack&backgroundColor=b6e3f4", label: "Jack" },
  { url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Kitty&backgroundColor=ffdfbf", label: "Kitty" },
];

const LANGUAGES = ["English", "Spanish", "French", "German", "Japanese", "Korean", "Italian", "Portuguese", "Hindi", "Arabic", "Chinese", "Turkish"];
const GENRES = [
  { name: "Action", emoji: "💥" },
  { name: "Adventure", emoji: "🗺️" },
  { name: "Animation", emoji: "🎨" },
  { name: "Comedy", emoji: "😂" },
  { name: "Crime", emoji: "🔍" },
  { name: "Documentary", emoji: "🎬" },
  { name: "Drama", emoji: "🎭" },
  { name: "Fantasy", emoji: "🧙" },
  { name: "Horror", emoji: "👻" },
  { name: "Mystery", emoji: "🔮" },
  { name: "Romance", emoji: "❤️" },
  { name: "Sci-Fi", emoji: "🚀" },
  { name: "Thriller", emoji: "😰" },
  { name: "Western", emoji: "🤠" },
];

const STEP_META = [
  { title: "Your Profile", subtitle: "Make it yours", icon: "👤" },
  { title: "Your Taste", subtitle: "What you love", icon: "🎬" },
  { title: "Your Watchlist", subtitle: "Pick 3 to start", icon: "📺" },
];

const slideVariants = {
  enter: (dir: number) => ({ x: dir > 0 ? 60 : -60, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir: number) => ({ x: dir > 0 ? -60 : 60, opacity: 0 }),
};

export default function OnboardingPage() {
  const router = useRouter();
  const { user, completeOnboarding } = useAuth();

  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState(1);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const [name, setName] = useState('');
  const [dob, setDob] = useState('');
  const [photoURL, setPhotoURL] = useState(AVATARS[0].url);

  const [selectedLanguages, setSelectedLanguages] = useState<Set<string>>(new Set(['English']));
  const [selectedGenres, setSelectedGenres] = useState<Set<string>>(new Set());

  const [shows, setShows] = useState<any[]>([]);
  const [selectedShows, setSelectedShows] = useState<Set<number>>(new Set());
  const [loadingShows, setLoadingShows] = useState(true);

  const addToWatchlist = useStore((state) => state.addToWatchlist);
  const removeFromWatchlist = useStore((state) => state.removeFromWatchlist);

  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.displayName || user.email?.split('@')[0] || '');
      if (user.photoURL) setPhotoURL(user.photoURL);
    }
  }, [user]);

  const [showsError, setShowsError] = useState(false);

  const loadPopularShows = async () => {
    setLoadingShows(true);
    setShowsError(false);
    try {
      const data = await getPopularShows();
      setShows((data.results || []).slice(0, 30));
    } catch (err) {
      console.error("Failed to load shows", err);
      setShowsError(true);
    } finally {
      setLoadingShows(false);
    }
  };

  useEffect(() => {
    loadPopularShows();
  }, []);

  const goTo = (next: number) => {
    setDirection(next > step ? 1 : -1);
    setStep(next);
  };

  const toggleLanguage = (lang: string) => {
    const next = new Set(selectedLanguages);
    if (next.has(lang)) {
      if (next.size > 1) next.delete(lang);
    } else {
      next.add(lang);
    }
    setSelectedLanguages(next);
  };

  const toggleGenre = (genre: string) => {
    const next = new Set(selectedGenres);
    if (next.has(genre)) next.delete(genre);
    else next.add(genre);
    setSelectedGenres(next);
  };

  const toggleShow = (show: any) => {
    const next = new Set(selectedShows);
    if (next.has(show.id)) {
      next.delete(show.id);
      removeFromWatchlist(show.id, 'tv');
    } else {
      next.add(show.id);
      addToWatchlist({
        id: show.id,
        name: show.name || show.title,
        poster_path: show.poster_path,
        backdrop_path: show.backdrop_path,
        number_of_seasons: 1,
        type: 'tv',
      });
    }
    setSelectedShows(next);
  };

  const handleFinish = async () => {
    if (selectedShows.size < 3) return;
    setSaving(true);
    setSaveError('');
    try {
      // Hydrate real season counts in parallel so Up Next can advance beyond Season 1
      const details = await Promise.allSettled(
        Array.from(selectedShows).map((id) => getShowDetails(id))
      );
      details.forEach((res) => {
        if (res.status === 'fulfilled' && res.value?.id) {
          const d = res.value;
          addToWatchlist({
            id: d.id,
            name: d.name,
            poster_path: d.poster_path,
            backdrop_path: d.backdrop_path,
            number_of_seasons: d.number_of_seasons || 1,
            number_of_episodes: d.number_of_episodes,
            type: 'tv',
            runtime: d.episode_run_time?.[0] || 45,
            original_language: d.original_language,
            genres: d.genres || [],
            seasons: (d.seasons || []).map((s: any) => ({
              season_number: s.season_number,
              episode_count: s.episode_count,
            })),
          });
        }
      });

      await completeOnboarding({
        displayName: (name.trim() || 'BingePulse Viewer').slice(0, 120),
        dob,
        photoURL,
        languages: Array.from(selectedLanguages),
        genres: Array.from(selectedGenres),
      });
    } catch (err: any) {
      setSaveError(err?.message || 'Unable to save profile right now. Please try again.');
      setSaving(false);
    }
  };

  const canProceedStep1 = name.trim().length > 0;
  const canProceedStep2 = selectedGenres.size >= 2;
  const canFinish = selectedShows.size >= 3;

  return (
    <div className="min-h-screen bg-background text-[var(--md-sys-color-on-surface)] flex flex-col">
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-[var(--md-sys-color-primary)]/20 blur-[120px]" />
        <div className="absolute top-1/2 -right-40 w-80 h-80 rounded-full bg-[var(--md-sys-color-secondary)]/12 blur-[100px]" />
        <div className="absolute -bottom-20 left-1/3 w-72 h-72 rounded-full bg-[var(--md-sys-color-primary-container)]/10 blur-[100px]" />
      </div>

      <div className="relative z-10 max-w-2xl mx-auto w-full px-6 pt-safe pb-4">
        <div className="flex items-center justify-between gap-2.5 mb-8">
          <div className="flex items-center gap-2.5">
            <BrandMark size={32} className="shadow-lg shadow-[var(--md-sys-color-primary-container)]/20" />
            <span className="text-sm font-black text-[var(--md-sys-color-on-surface)] tracking-tight">BingePulse</span>
          </div>
          <button
            type="button"
            onClick={async () => {
              try {
                await auth.signOut();
                router.push('/login');
              } catch {}
            }}
            className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] px-3 py-1.5 rounded-full bg-[var(--bp-glass-pill)] border border-[var(--bp-glass-border)] transition-colors"
          >
            Switch Account
          </button>
        </div>

        <div className="flex items-center gap-3 mb-2">
          {step > 1 && (
            <motion.button
              type="button"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              onClick={() => goTo(step - 1)}
              aria-label="Previous onboarding step"
              className="w-10 h-10 rounded-full bg-[var(--md-sys-color-surface-container-highest)] flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:opacity-80 transition-colors flex-shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </motion.button>
          )}
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold text-[var(--md-sys-color-primary)] uppercase tracking-widest">
                Step {step} of 3
              </span>
            </div>
            <h1 className="text-2xl font-black text-[var(--md-sys-color-on-surface)] leading-tight">
              {STEP_META[step - 1].title}
            </h1>
            <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              {STEP_META[step - 1].subtitle}
            </p>
          </div>
        </div>

        <div className="flex gap-1.5 mt-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="flex-1 h-1.5 rounded-full overflow-hidden bg-[var(--bp-divider)]">
              <motion.div
                className="h-full bg-[var(--md-sys-color-primary-container)] rounded-full"
                initial={{ width: 0 }}
                animate={{ width: step >= n ? '100%' : '0%' }}
                transition={{ duration: 0.4, ease: 'easeOut' }}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="relative z-10 flex-1 max-w-2xl mx-auto w-full px-6 pb-[calc(11rem+env(safe-area-inset-bottom,0px))]">
        <AnimatePresence custom={direction} mode="wait">
          {step === 1 && (
            <motion.div
              key="step1"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.3, ease: 'easeOut' }}
              className="space-y-7 pt-2"
            >
              <div>
                <p className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-widest mb-3 block">
                  Choose Avatar
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                  {AVATARS.map((av) => (
                    <button
                      type="button"
                      key={av.label}
                      onClick={() => setPhotoURL(av.url)}
                      aria-label={`Select ${av.label} avatar`}
                      className={`relative aspect-square rounded-full overflow-hidden transition-all duration-200 ${
                        photoURL === av.url
                          ? 'ring-2 ring-[var(--md-sys-color-primary)] ring-offset-2 ring-offset-background scale-110'
                          : 'opacity-60 hover:opacity-90 hover:scale-105'
                      }`}
                    >
                      <Image unoptimized src={av.url} alt={av.label} fill sizes="64px" className="object-cover" />
                      {photoURL === av.url && (
                        <div className="absolute inset-0 bg-[var(--md-sys-color-primary)]/20 flex items-center justify-center">
                          <Check className="w-4 h-4 text-white drop-shadow" strokeWidth={3} />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-4 p-4 bg-[var(--md-sys-color-surface-container)] border border-border/50 rounded-2xl">
                <div className="w-16 h-16 rounded-full overflow-hidden ring-2 ring-[var(--md-sys-color-primary)] flex-shrink-0 relative">
                  <Image unoptimized src={photoURL} alt="Selected avatar" fill sizes="64px" className="object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium mb-1">
                    Your profile preview
                  </p>
                  <p className="font-black text-[var(--md-sys-color-on-surface)] text-lg leading-tight truncate">
                    {name || 'Your Name'}
                  </p>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 truncate">{user?.email}</p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label htmlFor="onboard-name" className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-widest mb-1.5 block">
                    Display Name <span className="text-[var(--md-sys-color-primary)]">*</span>
                  </label>
                  <input
                    id="onboard-name"
                    type="text"
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'center', behavior: 'smooth' })}
                    className="w-full bg-[var(--md-sys-color-surface-container)] border border-border rounded-xl px-4 py-3 text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:border-[var(--md-sys-color-primary)] transition-colors text-sm font-medium"
                    placeholder="E.g. Alex Chen"
                    autoComplete="name"
                  />
                </div>
                <div>
                  <label htmlFor="onboard-dob" className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-widest mb-1.5 block">
                    Date of Birth <span className="text-[var(--md-sys-color-on-surface-variant)] text-[10px] normal-case font-normal">(optional)</span>
                  </label>
                  <input
                    id="onboard-dob"
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full bg-[var(--md-sys-color-surface-container)] border border-border rounded-xl px-4 py-3 text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:border-[var(--md-sys-color-primary)] transition-colors text-sm"
                  />
                </div>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step2"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.3, ease: 'easeOut' }}
              className="space-y-7 pt-2"
            >
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Globe className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                  <span className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-widest">
                    Preferred Languages
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {LANGUAGES.map((lang) => (
                    <button
                      type="button"
                      key={lang}
                      onClick={() => toggleLanguage(lang)}
                      className={`px-3.5 py-2 rounded-full text-sm font-semibold transition-all duration-200 ${
                        selectedLanguages.has(lang)
                          ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-lg shadow-[var(--md-sys-color-primary)]/20 scale-105'
                          : 'bg-[var(--md-sys-color-surface-container)] border border-border text-[var(--md-sys-color-on-surface-variant)] hover:border-[var(--md-sys-color-primary)]/50 hover:text-[var(--md-sys-color-on-surface)]'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Star className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                    <span className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-widest">
                      Favorite Genres
                    </span>
                  </div>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                      selectedGenres.size >= 2
                        ? 'text-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary)]/10'
                        : 'text-[var(--md-sys-color-on-surface-variant)] bg-[var(--md-sys-color-surface-container-highest)]'
                    }`}
                  >
                    {selectedGenres.size} selected {selectedGenres.size >= 2 ? '✓' : '(pick 2+)'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {GENRES.map(({ name: genre, emoji }) => (
                    <button
                      type="button"
                      key={genre}
                      onClick={() => toggleGenre(genre)}
                      className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-semibold transition-all duration-200 ${
                        selectedGenres.has(genre)
                          ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-lg shadow-[var(--md-sys-color-primary)]/20 scale-105'
                          : 'bg-[var(--md-sys-color-surface-container)] border border-border text-[var(--md-sys-color-on-surface-variant)] hover:border-[var(--md-sys-color-primary)]/50 hover:text-[var(--md-sys-color-on-surface)]'
                      }`}
                    >
                      <span>{emoji}</span>
                      {genre}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step3"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.3, ease: 'easeOut' }}
              className="pt-2"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                  <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] font-medium">
                    Tap a show to add it to your watchlist
                  </p>
                </div>
                <div
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black transition-colors ${
                    canFinish
                      ? 'bg-[var(--md-sys-color-primary)]/20 text-[var(--md-sys-color-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface-variant)]'
                  }`}
                >
                  <Tv className="w-3 h-3" />
                  {selectedShows.size}/3
                </div>
              </div>

              {loadingShows ? (
                <div className="flex justify-center items-center py-24">
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 className="w-8 h-8 animate-spin text-[var(--md-sys-color-primary)]" />
                    <p className="text-sm text-[var(--md-sys-color-on-surface-variant)]">
                      Loading popular shows…
                    </p>
                  </div>
                </div>
              ) : showsError || shows.length === 0 ? (
                <div className="glass-panel rounded-2xl p-8 text-center flex flex-col items-center gap-3 my-4">
                  <p className="text-sm text-[var(--md-sys-color-on-surface-variant)]">
                    Could not load popular shows right now.
                  </p>
                  <button
                    type="button"
                    onClick={loadPopularShows}
                    className="px-5 py-2 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-bold hover:opacity-90 transition-opacity"
                  >
                    Retry
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                  {shows.map((show, idx) => {
                    const isSelected = selectedShows.has(show.id);
                    const posterUrl = getImageUrl(show.poster_path, 'w500');
                    return (
                      <motion.button
                        type="button"
                        key={show.id}
                        initial={{ opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: idx * 0.015, duration: 0.25 }}
                        onClick={() => toggleShow(show)}
                        className={`relative aspect-[2/3] rounded-xl overflow-hidden transition-all duration-200 ${
                          isSelected
                            ? 'ring-2 ring-[var(--md-sys-color-primary)] ring-offset-1 ring-offset-background scale-[1.03]'
                            : 'opacity-80 hover:opacity-100 active:scale-95'
                        }`}
                      >
                        <Image
                          src={posterUrl}
                          alt={show.name || show.title}
                          fill
                          className="object-cover"
                          sizes="(max-width: 640px) 33vw, 25vw"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                          <p className="text-[10px] text-white font-bold leading-tight line-clamp-2">
                            {show.name || show.title}
                          </p>
                        </div>
                        <AnimatePresence>
                          {isSelected && (
                            <motion.div
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              className="absolute inset-0 bg-[var(--md-sys-color-primary)]/30 flex items-start justify-end p-2"
                            >
                              <div className="w-6 h-6 rounded-full bg-[var(--md-sys-color-primary)] flex items-center justify-center shadow-lg">
                                <Check className="w-3.5 h-3.5 text-[var(--md-sys-color-on-primary)]" strokeWidth={3} />
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </motion.button>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-20 px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-4 bg-gradient-to-t from-background via-background/95 to-transparent">
        <div className="max-w-2xl mx-auto">
          {saveError && (
            <p className="text-center text-xs text-red-400 mb-2 font-medium">{saveError}</p>
          )}
          {step < 3 ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => goTo(step + 1)}
              disabled={step === 1 ? !canProceedStep1 : !canProceedStep2}
              className="w-full py-4 rounded-full font-bold text-base bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] shadow-2xl shadow-[var(--md-sys-color-primary-container)]/30 flex justify-center items-center gap-2 transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:brightness-110"
            >
              Continue
              <ArrowRight className="w-5 h-5" />
            </motion.button>
          ) : (
            <>
              {!canFinish && (
                <p className="text-center text-xs text-[var(--md-sys-color-on-surface-variant)] mb-2 font-medium">
                  Select {3 - selectedShows.size} more show{3 - selectedShows.size !== 1 ? 's' : ''} to continue
                </p>
              )}
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={!canFinish || saving}
                onClick={handleFinish}
                className="w-full py-4 rounded-full font-bold text-base shadow-2xl shadow-[var(--md-sys-color-primary-container)]/30 flex justify-center items-center gap-2 transition-all disabled:opacity-40 disabled:cursor-not-allowed bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] hover:brightness-110"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Setting up your profile…
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    Start Watching
                  </>
                )}
              </motion.button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

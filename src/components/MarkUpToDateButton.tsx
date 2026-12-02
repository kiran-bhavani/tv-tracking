"use client";

import { CheckCheck, CheckCircle2, Loader2, AlertCircle } from "lucide-react";
import { useStore, WatchedEpisode } from "@/store/useStore";
import { getSeasonDetails } from "@/lib/tmdb-client";
import { canonicalEpisodeId, getLocalIsoDate, isEpisodeAired } from "@/lib/utils";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";

function Toast({
  message,
  type,
  onDismiss,
}: {
  message: string;
  type: 'success' | 'error';
  onDismiss: () => void;
}) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 4000);
    return () => clearTimeout(t);
  }, [onDismiss]);

  return (
    <motion.div
      initial={{ opacity: 0, y: -20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -20, scale: 0.95 }}
      className={`fixed top-4 left-4 right-4 z-[100] flex items-center gap-3 p-4 rounded-2xl shadow-2xl border max-w-md mx-auto ${
        type === 'success'
          ? 'bg-emerald-950/95 border-emerald-500/40 text-emerald-300'
          : 'bg-red-950/95 border-red-500/40 text-red-300'
      }`}
    >
      {type === 'success' ? (
        <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
      ) : (
        <AlertCircle className="w-5 h-5 flex-shrink-0" />
      )}
      <p className="text-sm font-semibold flex-1">{message}</p>
    </motion.div>
  );
}

function ConfirmModal({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center px-4 pb-6 sm:pb-0">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onCancel}
      />
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        className="relative w-full max-w-sm bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] rounded-3xl p-6 shadow-2xl"
      >
        <div className="w-14 h-14 rounded-2xl bg-[var(--md-sys-color-primary)]/10 flex items-center justify-center mb-4 mx-auto">
          <CheckCircle2 className="w-7 h-7 text-[var(--md-sys-color-primary)]" />
        </div>
        <h3 className="text-xl font-black text-center mb-2 text-[var(--md-sys-color-on-surface)]">
          Mark Up To Date?
        </h3>
        <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] text-center mb-6 leading-relaxed">
          Mark all aired episodes of this series as watched? Unreleased future episodes will stay unwatched.
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-3 bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] font-bold rounded-xl text-sm hover:opacity-90 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 py-3 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold rounded-xl text-sm hover:opacity-90 transition-colors"
          >
            Confirm
          </button>
        </div>
      </motion.div>
    </div>
  );
}

export default function MarkUpToDateButton({ showId, seasons }: { showId: number; seasons: any[] }) {
  const [isLoading, setIsLoading] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const markShowAsFinished = useStore((state) => state.markShowAsFinished);

  const handleMarkUpToDate = async () => {
    setShowConfirm(false);
    setIsLoading(true);
    try {
      const validSeasons = (seasons || []).filter((s) => s.season_number > 0);
      const airedEpisodes: WatchedEpisode[] = [];
      const todayIso = getLocalIsoDate();

      const seasonResults = await Promise.all(
        validSeasons.map((s) => getSeasonDetails(showId, s.season_number))
      );

      seasonResults.forEach((seasonData) => {
        if (seasonData?.episodes) {
          seasonData.episodes.forEach((ep: any) => {
            if (!ep.air_date || isEpisodeAired(ep.air_date, todayIso)) {
              airedEpisodes.push({
                id: canonicalEpisodeId(seasonData.season_number, ep.episode_number, ep.id),
                season: seasonData.season_number,
                episode: ep.episode_number,
              });
            }
          });
        }
      });

      markShowAsFinished(showId, airedEpisodes);
      setToast({
        message: `Marked ${airedEpisodes.length} aired episodes as watched!`,
        type: "success",
      });
    } catch (error) {
      console.error("Failed to fetch episodes", error);
      setToast({ message: "Failed to mark show as up to date.", type: "error" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setShowConfirm(true)}
        disabled={isLoading}
        className="h-14 px-4 flex-shrink-0 flex items-center justify-center gap-2 bg-[var(--md-sys-color-surface-container-highest)] border border-border rounded-2xl shadow-lg hover:bg-[var(--md-sys-color-surface-container-highest)]/80 transition-all active:scale-95 text-sm font-bold text-[var(--md-sys-color-on-surface)]"
        aria-label="Mark all aired episodes up to date"
        title="Mark all aired episodes up to date"
      >
        {isLoading ? (
          <Loader2 className="w-5 h-5 animate-spin text-[var(--md-sys-color-primary)]" />
        ) : (
          <CheckCheck className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
        )}
        <span>Catch Up</span>
      </button>

      <AnimatePresence>
        {toast && <Toast key="toast" message={toast.message} type={toast.type} onDismiss={() => setToast(null)} />}
        {showConfirm && (
          <ConfirmModal key="modal" onConfirm={handleMarkUpToDate} onCancel={() => setShowConfirm(false)} />
        )}
      </AnimatePresence>
    </>
  );
}

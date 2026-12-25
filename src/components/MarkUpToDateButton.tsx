"use client";

import { useState } from "react";
import { useStore, WatchedEpisode } from "@/store/useStore";
import { getSeasonDetails } from "@/lib/tmdb-client";
import { canonicalEpisodeId, getLocalIsoDate, isEpisodeAired } from "@/lib/utils";
import { showAppToast } from "@/components/ui/ToastProvider";
import AccessibleModal from "@/components/ui/AccessibleModal";

export default function MarkUpToDateButton({ showId, seasons }: { showId: number; seasons: any[] }) {
  const [isLoading, setIsLoading] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const markShowAsFinished = useStore((state) => state.markShowAsFinished);

  const handleMarkUpToDate = async () => {
    setShowConfirm(false);
    setIsLoading(true);

    try {
      const regularSeasons = seasons.filter((s) => s.season_number > 0);
      const seasonPromises = regularSeasons.map((s) => getSeasonDetails(showId, s.season_number));
      const settled = await Promise.allSettled(seasonPromises);
      const seasonsData = settled
        .filter((r): r is PromiseFulfilledResult<any> => r.status === 'fulfilled')
        .map((r) => r.value);

      const todayIso = getLocalIsoDate();
      const airedEpisodes: WatchedEpisode[] = [];

      seasonsData.forEach((seasonData) => {
        if (seasonData && seasonData.episodes) {
          seasonData.episodes.forEach((ep: any) => {
            if (isEpisodeAired(ep.air_date, todayIso)) {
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
      showAppToast(`Marked ${airedEpisodes.length} aired episodes as watched!`, "success");
    } catch (error) {
      console.error("Failed to fetch episodes", error);
      showAppToast("Failed to mark show as up to date.", "error");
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
        className="h-11 px-4 flex-shrink-0 flex items-center justify-center gap-2 glass-panel rounded-full hover:border-[var(--md-sys-color-primary)]/40 transition-all active:scale-95 text-[13px] font-bold text-[var(--md-sys-color-on-surface)]"
        aria-label="Mark all aired episodes up to date"
        title="Mark all aired episodes up to date"
      >
        <span
          className={`material-symbols-rounded text-[20px] text-[var(--md-sys-color-primary)] ${
            isLoading ? "animate-spin" : ""
          }`}
        >
          {isLoading ? "progress_activity" : "done_all"}
        </span>
        <span>Catch Up</span>
      </button>

      <AccessibleModal open={showConfirm} onClose={() => setShowConfirm(false)} unstyled labelledBy="catch-up-title">
        <div className="w-[min(92vw,24rem)] glass-tier-2 rounded-[2rem] border border-[var(--bp-divider)] p-6 shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-[var(--md-sys-color-primary)]/15 border border-[var(--md-sys-color-primary)]/30 flex items-center justify-center mb-4 mx-auto">
            <span className="material-symbols-rounded text-[28px] text-[var(--md-sys-color-primary)]">done_all</span>
          </div>
          <h3 id="catch-up-title" className="text-xl font-bold text-center mb-2 text-[var(--md-sys-color-on-surface)]">
            Mark Up To Date?
          </h3>
          <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] text-center mb-6 leading-relaxed">
            Mark all aired episodes of this series as watched? Unreleased future episodes will stay unwatched.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setShowConfirm(false)}
              className="flex-1 py-3 bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface)] font-bold rounded-full text-sm transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleMarkUpToDate}
              className="flex-1 py-3 bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] font-bold rounded-full text-sm hover:brightness-110 transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
            >
              Catch Up
            </button>
          </div>
        </div>
      </AccessibleModal>
    </>
  );
}

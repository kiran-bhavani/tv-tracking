'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useInView } from 'react-intersection-observer';
import { getImageUrl } from '@/lib/utils';
import { getMovieExtras, getShowExtras } from '@/lib/tmdb-client';
import ShowCard from '@/components/ShowCard';
import MediaGallery from '@/components/MediaGallery';
import ShowComments from '@/components/ShowComments';
import TriviaQuotesCard from '@/components/TriviaQuotesCard';
import MdlBadges from '@/components/MdlBadges';
import MovieSpecsCard from '@/components/MovieSpecsCard';
import MovieCollectionCard from '@/components/MovieCollectionCard';

function CastGrid({ cast }: { cast: any[] }) {
  if (!cast.length) return null;
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-[20px] font-semibold text-[var(--md-sys-color-on-surface)]">Top Cast</h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
        {cast.slice(0, 10).map((actor) => (
          <Link
            href={`/person/${actor.id}`}
            key={actor.id}
            className="glass-tier-1 rounded-[1.25rem] p-2.5 flex flex-col gap-2 hover:bg-[var(--bp-surface-hover)] liquid-spring group"
          >
            <div className="w-full aspect-[3/4] rounded-[0.875rem] overflow-hidden relative bg-[var(--md-sys-color-surface-container-high)]">
              {actor.profile_path ? (
                <Image
                  src={getImageUrl(actor.profile_path, 'w342')}
                  alt={actor.name}
                  fill
                  sizes="140px"
                  className="object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">
                  <span className="material-symbols-rounded text-[32px]">person</span>
                </div>
              )}
            </div>
            <div className="px-0.5 min-w-0">
              <p className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] truncate leading-tight">
                {actor.name}
              </p>
              <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate leading-tight mt-0.5">
                {actor.character}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function SimilarRow({
  title,
  items,
  mediaType,
}: {
  title: string;
  items: any[];
  mediaType: 'tv' | 'movie';
}) {
  if (!items.length) return null;
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-[20px] font-semibold text-[var(--md-sys-color-on-surface)]">{title}</h2>
      <div className="flex overflow-x-auto gap-4 pb-2 snap-x snap-mandatory hide-scrollbar">
        {items.slice(0, 10).map((item) => (
          <ShowCard key={item.id} show={mediaType === 'movie' ? { ...item, media_type: 'movie' } : item} />
        ))}
      </div>
    </section>
  );
}

function ExtrasStatus({ error, onRetry }: { error: boolean; onRetry: () => void }) {
  if (error) {
    return (
      <div className="glass-tier-1 rounded-[1.5rem] p-4 flex items-center justify-between gap-3">
        <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)]">Could not load cast and extras.</p>
        <button
          type="button"
          onClick={onRetry}
          className="px-4 py-2 rounded-full glass-tier-2 text-[13px] font-semibold text-[var(--md-sys-color-on-surface)]"
        >
          Retry
        </button>
      </div>
    );
  }
  return <div className="h-16 rounded-[1.5rem] bg-[var(--bp-surface-subtle)]" aria-hidden="true" />;
}

export function ShowCatalogExtras({
  showId,
  title,
  tagline,
  originalName,
  originalLanguage,
  isAnime,
}: {
  showId: number;
  title: string;
  tagline?: string;
  originalName?: string;
  originalLanguage?: string;
  isAnime?: boolean;
}) {
  const { ref, inView } = useInView({ triggerOnce: true, rootMargin: '280px 0px' });
  const [extras, setExtras] = useState<any>(null);
  const [error, setError] = useState(false);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!inView) return;
    let cancelled = false;
    setError(false);
    getShowExtras(showId)
      .then((data) => {
        if (!cancelled) setExtras(data);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [inView, showId, nonce]);

  const similar =
    extras?.recommendations?.results?.length > 0
      ? extras.recommendations.results
      : extras?.similar?.results || [];

  return (
    <div ref={ref} className="flex flex-col gap-7">
      {!extras ? (
        <ExtrasStatus error={error} onRetry={() => setNonce((n) => n + 1)} />
      ) : (
        <>
          <MdlBadges
            title={title}
            originalName={originalName}
            originalLanguage={originalLanguage}
            mediaType="tv"
            translationLanguages={(extras.translations?.translations || []).map((t: any) => t.english_name || t.name)}
            keywords={extras.keywords?.results || []}
          />
          <TriviaQuotesCard title={title} type="show" tagline={tagline} />
          <MediaGallery videos={extras.videos?.results} images={extras.images?.backdrops?.slice(0, 8)} />
          <CastGrid cast={extras.credits?.cast || []} />
          <ShowComments id={showId} type="show" title={title} isAnime={isAnime} />
          <SimilarRow title="Similar Shows" items={similar} mediaType="tv" />
        </>
      )}
    </div>
  );
}

export function MovieCatalogExtras({
  movie,
  isAnime,
}: {
  movie: any;
  isAnime?: boolean;
}) {
  const { ref, inView } = useInView({ triggerOnce: true, rootMargin: '280px 0px' });
  const [extras, setExtras] = useState<any>(null);
  const [error, setError] = useState(false);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!inView) return;
    let cancelled = false;
    setError(false);
    getMovieExtras(movie.id)
      .then((data) => {
        if (!cancelled) setExtras(data);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [inView, movie.id, nonce]);

  const similar =
    extras?.recommendations?.results?.length > 0
      ? extras.recommendations.results
      : extras?.similar?.results || [];

  return (
    <div ref={ref} className="flex flex-col gap-7">
      {!extras ? (
        <ExtrasStatus error={error} onRetry={() => setNonce((n) => n + 1)} />
      ) : (
        <>
          <MdlBadges
            title={movie.title}
            originalName={movie.original_title}
            originalLanguage={movie.original_language}
            mediaType="movie"
            translationLanguages={(extras.translations?.translations || []).map((t: any) => t.english_name || t.name)}
            keywords={extras.keywords?.keywords || []}
          />
          <MovieSpecsCard movie={{ ...movie, credits: extras.credits }} />
          {movie.belongs_to_collection && (
            <MovieCollectionCard collectionId={movie.belongs_to_collection.id} currentMovieId={movie.id} />
          )}
          <TriviaQuotesCard title={movie.title} type="movie" tagline={movie.tagline} />
          <MediaGallery videos={extras.videos?.results} images={extras.images?.backdrops?.slice(0, 8)} />
          <CastGrid cast={extras.credits?.cast || []} />
          <ShowComments id={movie.id} type="movie" title={movie.title} isAnime={isAnime} />
          <SimilarRow title="Similar Movies" items={similar} mediaType="movie" />
        </>
      )}
    </div>
  );
}

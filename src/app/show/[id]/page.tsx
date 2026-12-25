import Image from 'next/image';
import DynamicThemeProvider from '@/components/DynamicThemeProvider';
import Link from 'next/link';
import BackButton from '@/components/BackButton';
import { notFound } from 'next/navigation';
import { getShowDetails } from '@/lib/tmdb';
import { getImageUrl, formatBingeTime, extractTvRating } from '@/lib/utils';
import WatchlistButton from '@/components/WatchlistButton';
import ShowProgress from '@/components/ShowProgress';
import ShowRatingBar from '@/components/ShowRatingBar';
import SeasonAccordion from '@/components/SeasonAccordion';
import MarkUpToDateButton from '@/components/MarkUpToDateButton';
import ShowCard from '@/components/ShowCard';
import SaveToListButton from '@/components/SaveToListButton';
import OverviewText from '@/components/OverviewText';
import MediaGallery from '@/components/MediaGallery';
import ShowPlaylistsManager from '@/components/ShowPlaylistsManager';
import WatchProviders from '@/components/WatchProviders';
import NextEpisodeCard from '@/components/NextEpisodeCard';
import ShowrunnerCard from '@/components/ShowrunnerCard';
import ShareStoryButton from '@/components/ShareStoryButton';
import MdlBadges from '@/components/MdlBadges';
import ShowComments from '@/components/ShowComments';
import TriviaQuotesCard from '@/components/TriviaQuotesCard';
import { fetchOmdbDetails } from '@/lib/omdb';
import { fetchTraktDetails } from '@/lib/trakt';
import { fetchTvmazeShow } from '@/lib/tvmaze';
import type { Metadata } from 'next';

export const revalidate = 86400;

export async function generateStaticParams() {
  return [{ id: '1396' }, { id: '66732' }, { id: '94605' }, { id: '100088' }];
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  try {
    const show = await getShowDetails(id);
    if (!show?.name) return { title: 'Show' };
    const description = (show.overview || `Track ${show.name} on BingePulse.`).slice(0, 160);
    const image = show.backdrop_path || show.poster_path;
    return {
      title: show.name,
      description,
      openGraph: {
        title: `${show.name} | BingePulse`,
        description,
        images: image ? [{ url: `https://image.tmdb.org/t/p/w780${image}` }] : undefined,
      },
    };
  } catch {
    return { title: 'Show' };
  }
}

export default async function ShowDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let show: any;
  try {
    show = await getShowDetails(id);
    if (!show || !show.id) notFound();
  } catch {
    notFound();
  }

  const backdropUrl = getImageUrl(show.backdrop_path, 'w780');
  const posterUrl = getImageUrl(show.poster_path, 'w500');

  const similarShows =
    show.recommendations?.results?.length > 0
      ? show.recommendations.results
      : show.similar?.results || [];

  let finalOverview = show.overview;
  let traktRating: string | null = null;
  let imdbRating: string | null = null;

  if (!finalOverview || finalOverview.length < 10) {
    const [traktResult, tvmazeResult, omdbResult] = await Promise.allSettled([
      fetchTraktDetails(show.id, 'show'),
      fetchTvmazeShow(show.name),
      fetchOmdbDetails(show.name, 'tv'),
    ]);

    if (traktResult.status === 'fulfilled' && traktResult.value?.overview) {
      finalOverview = traktResult.value.overview;
      traktRating = traktResult.value.rating ? traktResult.value.rating.toFixed(1) : null;
    } else if (tvmazeResult.status === 'fulfilled' && tvmazeResult.value?.summary) {
      finalOverview = tvmazeResult.value.summary.replace(/<[^>]*>?/gm, '');
    } else if (omdbResult.status === 'fulfilled' && omdbResult.value) {
      finalOverview = omdbResult.value.overview || finalOverview;
      imdbRating = omdbResult.value.imdbRating;
    }
  }

  const tvRating = extractTvRating(show);
  const bingeDuration = formatBingeTime(show.number_of_episodes, show.episode_run_time?.[0] || 45);
  const primaryNetwork = show.networks?.[0];
  const compactSeasons = Array.isArray(show.seasons)
    ? show.seasons.map((s: any) => ({
        season_number: s.season_number,
        episode_count: s.episode_count,
      }))
    : [];

  return (
    <DynamicThemeProvider imageUrl={posterUrl}>
      <div className="min-h-screen pb-nav">
        <div className="max-w-7xl w-full mx-auto px-4 md:px-8 pt-4 md:pt-6 flex flex-col gap-8">
          {/* Liquid Glass Backdrop Hero */}
          <section className="relative rounded-[2rem] glass-tier-1">
            <div className="absolute inset-0 rounded-[2rem] overflow-hidden">
              <Image
                src={backdropUrl}
                alt={show.name}
                fill
                sizes="100vw"
                className="object-cover object-[50%_20%]"
                priority
              />
              <div className="absolute inset-0 cinema-grain pointer-events-none" />
              <div className="absolute inset-0 bg-gradient-to-t from-[var(--md-sys-color-surface-container-lowest)] via-[var(--md-sys-color-surface-container-lowest)]/80 to-[var(--md-sys-color-surface-container-lowest)]/30" />
              <div className="absolute inset-0 bg-gradient-to-r from-[var(--md-sys-color-surface-container-lowest)]/95 via-[var(--md-sys-color-surface-container-lowest)]/60 to-transparent" />
            </div>

            <BackButton />

            <div className="relative z-10 p-5 pt-16 sm:p-8 sm:pt-20 flex flex-col lg:flex-row gap-6 lg:gap-8 items-start lg:items-end">
              {/* Show Poster */}
              <div className="w-32 sm:w-44 lg:w-48 shrink-0 rounded-[1rem] overflow-hidden glass-tier-2 shadow-2xl relative aspect-[2/3]">
                <Image
                  src={posterUrl}
                  alt={show.name}
                  fill
                  sizes="(max-width: 640px) 128px, 192px"
                  className="object-cover"
                  priority
                />
              </div>

              {/* Hero Metadata & Actions */}
              <div className="flex-1 flex flex-col gap-3.5 min-w-0 w-full">
                {/* Status & Rating Pills */}
                <div className="flex flex-wrap items-center gap-2">
                  {primaryNetwork && (
                    primaryNetwork.logo_path ? (
                      <div className="h-7 w-16 relative bg-white/85 backdrop-blur-md border border-white/20 px-2 py-0.5 rounded-full shadow-sm">
                        <Image
                          src={getImageUrl(primaryNetwork.logo_path, 'w92')}
                          alt={primaryNetwork.name}
                          fill
                          sizes="64px"
                          className="object-contain p-1"
                        />
                      </div>
                    ) : (
                      <span className="px-3 py-1 rounded-full glass-tier-2 text-[12px] font-semibold text-[var(--md-sys-color-on-surface)]">
                        {primaryNetwork.name}
                      </span>
                    )
                  )}
                  <span className="px-3 py-1 rounded-full glass-tier-2 text-[12px] font-semibold text-[var(--md-sys-color-primary)] flex items-center gap-1 tabular-nums">
                    <span className="material-symbols-rounded text-[15px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                    {typeof show.vote_average === 'number' ? show.vote_average.toFixed(1) : 'N/A'} TMDB
                    {imdbRating && ` · IMDb ${imdbRating}`}
                    {traktRating && ` · Trakt ${traktRating}`}
                  </span>
                  {tvRating && (
                    <span className="px-3 py-1 rounded-full glass-tier-2 text-[12px] font-semibold text-[var(--md-sys-color-on-surface)]">
                      {tvRating}
                    </span>
                  )}
                  {show.status && (
                    <span className="px-3 py-1 rounded-full glass-tier-2 text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                      {show.status}
                    </span>
                  )}
                  <span className="px-3 py-1 rounded-full glass-tier-2 text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                    {show.number_of_seasons} {show.number_of_seasons === 1 ? 'Season' : 'Seasons'}
                  </span>
                </div>

                {/* Title & Subline */}
                <div>
                  <h1 className="text-3xl sm:text-5xl font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight leading-tight">
                    {show.name}
                  </h1>
                  <p className="mt-2 text-[14px] sm:text-[15px] text-[var(--md-sys-color-on-surface-variant)]">
                    {show.first_air_date?.split('-')[0] || 'TBA'}
                    {show.genres?.length > 0 && ` · ${show.genres.slice(0, 3).map((g: any) => g.name).join(' · ')}`}
                    {bingeDuration && ` · Binge: ${bingeDuration} (${show.number_of_episodes} eps)`}
                  </p>
                </div>

                {/* Genre Pills */}
                {show.genres && show.genres.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {show.genres.map((genre: any) => (
                      <Link
                        key={genre.id}
                        href={`/discover?genre=${genre.id}`}
                        className="text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)] glass-tier-2 hover:bg-[var(--md-sys-color-primary-container)]/20 hover:text-[var(--md-sys-color-primary)] px-3 py-1 rounded-full transition-colors"
                      >
                        {genre.name}
                      </Link>
                    ))}
                  </div>
                )}

                {/* Action Row */}
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <WatchlistButton
                    show={{
                      id: show.id,
                      name: show.name,
                      poster_path: show.poster_path,
                      backdrop_path: show.backdrop_path,
                      number_of_seasons: show.number_of_seasons,
                      number_of_episodes: show.number_of_episodes,
                      type: 'tv',
                      runtime: show.episode_run_time?.[0] || 45,
                      genres: show.genres || [],
                      seasons: compactSeasons,
                      vote_average: typeof show.vote_average === 'number' ? show.vote_average : undefined,
                    }}
                  />
                  <MarkUpToDateButton showId={show.id} seasons={show.seasons || []} />
                  <SaveToListButton showId={show.id} mediaType="tv" />
                  <ShareStoryButton
                    title={show.name}
                    posterPath={show.poster_path}
                    backdropPath={show.backdrop_path}
                    type="show"
                    rating={show.vote_average}
                    year={show.first_air_date?.split('-')[0]}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Mobile: progress and next episode sit above seasons */}
          <div className="lg:hidden flex flex-col gap-5">
            <ShowProgress
              showId={show.id}
              totalEpisodes={show.number_of_episodes || 0}
              mediaType="tv"
              nextEpisodeAirDate={show.next_episode_to_air?.air_date}
            />
            {show.next_episode_to_air && <NextEpisodeCard nextEpisode={show.next_episode_to_air} />}
            <section className="flex flex-col gap-4">
              <h2 className="text-[20px] font-semibold text-[var(--md-sys-color-on-surface)]">Seasons &amp; Episodes</h2>
              <SeasonAccordion showId={show.id} seasons={show.seasons || []} />
            </section>
          </div>

          {/* 2-Column Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Sidebar (4 columns) */}
            <aside className="lg:col-span-4 lg:sticky lg:top-6 flex flex-col gap-5">
              <div className="hidden lg:flex lg:flex-col lg:gap-5">
                <ShowProgress
                  showId={show.id}
                  totalEpisodes={show.number_of_episodes || 0}
                  mediaType="tv"
                  nextEpisodeAirDate={show.next_episode_to_air?.air_date}
                />
                {show.next_episode_to_air && <NextEpisodeCard nextEpisode={show.next_episode_to_air} />}
              </div>
              <ShowRatingBar showId={show.id} />
              {show.created_by && show.created_by.length > 0 && <ShowrunnerCard createdBy={show.created_by} />}
              <WatchProviders providersData={show["watch/providers"]} />
              <ShowPlaylistsManager showId={show.id} />
            </aside>

            {/* Right Main Column (8 columns) */}
            <div className="lg:col-span-8 flex flex-col gap-7 min-w-0">
              <section className="hidden lg:flex flex-col gap-4">
                <h2 className="text-[20px] font-semibold text-[var(--md-sys-color-on-surface)]">Seasons &amp; Episodes</h2>
                <SeasonAccordion showId={show.id} seasons={show.seasons || []} />
              </section>
              <div className="glass-tier-1 rounded-[2rem] p-5 sm:p-6">
                <OverviewText initialText={finalOverview} language={show.original_language} type="show" title={show.name} />
                <div className="mt-4">
                  <MdlBadges
                    title={show.name}
                    originalName={show.original_name}
                    originalLanguage={show.original_language}
                    mediaType="tv"
                    translationLanguages={(show.translations?.translations || []).map((t: any) => t.english_name || t.name)}
                    keywords={show.keywords?.results || []}
                  />
                </div>
              </div>

              <TriviaQuotesCard title={show.name} type="show" tagline={show.tagline} />
              <MediaGallery videos={show.videos?.results} images={show.images?.backdrops?.slice(0, 8)} />

              {show.credits?.cast?.length > 0 && (
                <section className="flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[20px] font-semibold text-[var(--md-sys-color-on-surface)]">Top Cast</h2>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                    {show.credits.cast.slice(0, 10).map((actor: any) => (
                      <Link
                        href={`/person/${actor.id}`}
                        key={actor.id}
                        className="glass-tier-1 rounded-[1.25rem] p-2.5 flex flex-col gap-2 hover:bg-[var(--bp-surface-hover)] liquid-spring group"
                      >
                        <div className="w-full aspect-[3/4] rounded-[0.875rem] overflow-hidden relative bg-[var(--md-sys-color-surface-container-high)]">
                          {actor.profile_path ? (
                            <Image
                              src={getImageUrl(actor.profile_path, 'w500')}
                              alt={actor.name}
                              fill
                              sizes="140px"
                              className="object-cover transition-transform duration-500 group-hover:scale-105"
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
              )}

              <ShowComments
                id={show.id}
                type="show"
                title={show.name}
                isAnime={show.original_language === 'ja' || Boolean(show.genres?.some((g: any) => g.id === 16))}
              />

              {similarShows.length > 0 && (
                <section className="flex flex-col gap-4">
                  <h2 className="text-[20px] font-semibold text-[var(--md-sys-color-on-surface)]">
                    Similar Shows
                  </h2>
                  <div className="flex overflow-x-auto gap-4 pb-2 snap-x snap-mandatory hide-scrollbar">
                    {similarShows.slice(0, 10).map((similarShow: any) => (
                      <ShowCard key={similarShow.id} show={similarShow} />
                    ))}
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      </div>
    </DynamicThemeProvider>
  );
}

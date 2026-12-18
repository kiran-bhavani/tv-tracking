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

export const revalidate = 86400;

export async function generateStaticParams() {
  return [{ id: '1396' }, { id: '66732' }, { id: '94605' }, { id: '100088' }];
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

  const backdropUrl = getImageUrl(show.backdrop_path, 'original');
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
      <div className="min-h-screen bg-[var(--md-sys-color-background)] pb-32">
        <div className="relative h-72 sm:h-80 w-full">
          <Image
            src={backdropUrl}
            alt={show.name}
            fill
            sizes="100vw"
            className="object-cover object-[50%_20%]"
            priority
          />
          <div className="cinema-grain" />
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--md-sys-color-background)] via-[var(--md-sys-color-background)]/45 to-black/30" />
          <BackButton />
        </div>

        <div className="max-w-7xl mx-auto">
          <div className="px-4 -mt-20 relative z-10 flex gap-4">
            <div className="w-28 h-40 sm:w-36 sm:h-52 flex-shrink-0 rounded-xl overflow-hidden border border-border shadow-2xl relative bg-[var(--md-sys-color-surface-container-highest)]">
              <Image
                src={posterUrl}
                alt={show.name}
                fill
                sizes="(max-width: 640px) 112px, 144px"
                className="object-cover"
                priority
              />
            </div>

            <div className="pt-8 flex flex-col justify-end pb-2 min-w-0">
              {primaryNetwork && (
                <div className="flex items-center gap-1.5 mb-1.5">
                  {primaryNetwork.logo_path ? (
                    <div className="h-6 w-16 relative bg-white/85 backdrop-blur-md border border-[var(--bp-glass-border)] px-2 py-0.5 rounded-full shadow-sm">
                      <Image
                        src={getImageUrl(primaryNetwork.logo_path, 'w92')}
                        alt={primaryNetwork.name}
                        fill
                        sizes="64px"
                        className="object-contain p-1"
                      />
                    </div>
                  ) : (
                    <span className="text-[10px] uppercase font-black text-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary)]/10 px-2.5 py-0.5 rounded-full border border-[var(--md-sys-color-primary)]/20">
                      {primaryNetwork.name}
                    </span>
                  )}
                </div>
              )}

              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--md-sys-color-on-surface)] leading-tight">
                {show.name}
              </h1>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-2 text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
                <span className="flex items-center gap-1 text-[var(--md-sys-color-primary)]">
                  <span className="material-symbols-rounded text-[16px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                  {typeof show.vote_average === 'number' ? show.vote_average.toFixed(1) : 'N/A'}
                  {imdbRating && ` • IMDb ${imdbRating}`}
                  {traktRating && ` • Trakt ${traktRating}`}
                </span>
                {tvRating && (
                  <>
                    <span>•</span>
                    <span className="text-[10px] font-black border border-border px-1.5 py-0.5 rounded text-[var(--md-sys-color-on-surface)]">
                      {tvRating}
                    </span>
                  </>
                )}
                <span>•</span>
                <span>{show.first_air_date?.split('-')[0] || 'TBA'}</span>
                <span>•</span>
                <span>{show.status}</span>
                <span>•</span>
                <span>{show.number_of_seasons} S</span>
              </div>

              {bingeDuration && (
                <div className="mt-1 text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                  🕒 Binge time: <span className="text-[var(--md-sys-color-on-surface)] font-bold">{bingeDuration}</span> (
                  {show.number_of_episodes} eps)
                </div>
              )}
            </div>
          </div>

          <div className="lg:grid lg:grid-cols-12 lg:gap-8 lg:items-start mt-4">
            <div className="lg:col-span-5 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto hide-scrollbar">
              {show.genres && show.genres.length > 0 && (
                <div className="px-4 flex flex-wrap gap-2">
                  {show.genres.map((genre: any) => (
                    <Link
                      key={genre.id}
                      href={`/discover?genre=${genre.id}`}
                      className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] bg-[var(--md-sys-color-surface-container-highest)]/60 hover:bg-[var(--md-sys-color-primary)]/20 hover:text-[var(--md-sys-color-primary)] border border-border/50 px-3 py-1.5 rounded-full transition-colors"
                    >
                      {genre.name}
                    </Link>
                  ))}
                </div>
              )}

              <div className="px-4 mt-5 flex flex-wrap gap-3">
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

              <ShowProgress
                showId={show.id}
                totalEpisodes={show.number_of_episodes || 0}
                mediaType="tv"
                nextEpisodeAirDate={show.next_episode_to_air?.air_date}
              />
              <ShowRatingBar showId={show.id} />

              {show.next_episode_to_air && <NextEpisodeCard nextEpisode={show.next_episode_to_air} />}
              {show.created_by && show.created_by.length > 0 && <ShowrunnerCard createdBy={show.created_by} />}
              <div className="px-4">
                <WatchProviders providersData={show["watch/providers"]} />
              </div>

              <div className="px-4">
                <ShowPlaylistsManager showId={show.id} />
              </div>
            </div>

            <div className="lg:col-span-7">
              <OverviewText initialText={finalOverview} language={show.original_language} type="show" title={show.name} />
              <div className="px-4">
                <MdlBadges
                  title={show.name}
                  originalName={show.original_name}
                  originalLanguage={show.original_language}
                  mediaType="tv"
                  translationLanguages={(show.translations?.translations || []).map((t: any) => t.english_name || t.name)}
                  keywords={show.keywords?.results || []}
                />
              </div>
              <TriviaQuotesCard title={show.name} type="show" tagline={show.tagline} />

              <MediaGallery videos={show.videos?.results} images={show.images?.backdrops?.slice(0, 8)} />

              {show.credits?.cast?.length > 0 && (
                <div className="mt-8">
                  <h3 className="text-[18px] font-medium text-[var(--md-sys-color-on-surface)] px-4 mb-4">Cast</h3>
                  <div className="flex overflow-x-auto gap-3 px-4 snap-x snap-mandatory hide-scrollbar">
                    {show.credits.cast.slice(0, 10).map((actor: any) => (
                      <Link href={`/person/${actor.id}`} key={actor.id} className="flex-shrink-0 w-28 snap-start group">
                        <div className="w-full aspect-[2/3] rounded-[var(--radius-xl)] overflow-hidden relative mb-2 bg-[var(--md-sys-color-surface-container-high)] shadow-sm">
                          {actor.profile_path ? (
                            <Image
                              src={getImageUrl(actor.profile_path, 'w500')}
                              alt={actor.name}
                              fill
                              sizes="112px"
                              className="object-cover transition-transform duration-[var(--motion-duration-long2)] group-hover:scale-105"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">
                              <span className="material-symbols-rounded text-[32px]">person</span>
                            </div>
                          )}
                        </div>
                        <p className="text-[12px] font-medium text-[var(--md-sys-color-on-surface)] truncate leading-tight transition-colors">
                          {actor.name}
                        </p>
                        <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate leading-tight mt-0.5">
                          {actor.character}
                        </p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              <div className="px-4 mt-8">
                <h3 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] mb-3">Seasons</h3>
                <SeasonAccordion showId={show.id} seasons={show.seasons || []} />
              </div>

              <ShowComments
                id={show.id}
                type="show"
                title={show.name}
                isAnime={show.original_language === 'ja' || Boolean(show.genres?.some((g: any) => g.id === 16))}
              />

              {similarShows.length > 0 && (
                <div className="mt-8">
                  <h3 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] px-4 mb-3">
                    Similar Shows
                  </h3>
                  <div className="flex overflow-x-auto gap-4 px-4 pb-4 snap-x snap-mandatory hide-scrollbar">
                    {similarShows.slice(0, 10).map((similarShow: any) => (
                      <ShowCard key={similarShow.id} show={similarShow} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </DynamicThemeProvider>
  );
}

import Image from 'next/image';
import DynamicThemeProvider from '@/components/DynamicThemeProvider';
import BackButton from '@/components/BackButton';
import DetailNavActions from '@/components/DetailNavActions';
import { notFound } from 'next/navigation';
import { getShowDetails } from '@/lib/tmdb';
import { getImageUrl, formatBingeTime, extractTvRating } from '@/lib/utils';
import WatchlistButton from '@/components/WatchlistButton';
import ShowProgress from '@/components/ShowProgress';
import ShowRatingBar from '@/components/ShowRatingBar';
import SeasonAccordion from '@/components/SeasonAccordion';
import MarkUpToDateButton from '@/components/MarkUpToDateButton';
import SaveToListButton from '@/components/SaveToListButton';
import OverviewText from '@/components/OverviewText';
import ShowPlaylistsManager from '@/components/ShowPlaylistsManager';
import YouTubeAutoLinker from '@/components/YouTubeAutoLinker';
import WatchProviders from '@/components/WatchProviders';
import NextEpisodeCard from '@/components/NextEpisodeCard';
import ShowrunnerCard from '@/components/ShowrunnerCard';
import ShareStoryButton from '@/components/ShareStoryButton';
import { ShowCatalogExtras } from '@/components/CatalogExtras';
import PreviouslyOnCard from '@/components/PreviouslyOnCard';
import { fetchOmdbDetails } from '@/lib/omdb';
import { fetchTraktDetails } from '@/lib/trakt';
import { fetchTvmazeShow } from '@/lib/tvmaze';
import type { Metadata } from 'next';
import CatalogLoadError from '@/components/CatalogLoadError';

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
  } catch (err) {
    if (String(err).includes('404')) notFound();
    return <CatalogLoadError title="Could not load this show" />;
  }

  const backdropUrl = getImageUrl(show.backdrop_path, 'w780');
  const posterUrl = getImageUrl(show.poster_path, 'w500');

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
  const isAnime = show.original_language === 'ja' || Boolean(show.genres?.some((g: any) => g.id === 16));

  return (
    <DynamicThemeProvider imageUrl={posterUrl}>
      <div className="min-h-screen pb-nav">
        <div className="max-w-7xl w-full mx-auto px-4 md:px-8 pt-[max(0.75rem,env(safe-area-inset-top))] md:pt-5 flex flex-col gap-5">
          <section className="bp-hero relative rounded-[1.5rem] glass-tier-1">
            <div className="absolute inset-0 rounded-[1.5rem] overflow-hidden">
              <Image
                src={backdropUrl}
                alt={show.name}
                fill
                sizes="100vw"
                className="object-cover object-[50%_20%]"
                priority
              />
              <div className="absolute inset-0 cinema-grain pointer-events-none" />
              <div className="absolute inset-0 bp-hero-scrim-y" />
              <div className="absolute inset-0 bp-hero-scrim-x" />
            </div>

            <BackButton />
            <DetailNavActions />

            <div className="relative z-10 p-4 pt-[4.5rem] sm:p-5 sm:pt-[4.75rem] flex flex-col gap-3">
              <div className="flex flex-row gap-4 items-end">
              <div className="w-20 sm:w-28 shrink-0 rounded-[0.875rem] overflow-hidden glass-tier-2 shadow-2xl relative aspect-[2/3]">
                <Image
                  src={posterUrl}
                  alt={show.name}
                  fill
                  sizes="(max-width: 640px) 80px, 112px"
                  className="object-cover"
                  priority
                />
              </div>

              <div className="bp-hero-copy flex-1 flex flex-col gap-2.5 min-w-0 w-full">
                <div className="flex flex-wrap items-center gap-1.5 pr-[6.5rem] sm:pr-0">
                  {primaryNetwork && (
                    primaryNetwork.logo_path ? (
                      <div className="h-6 w-14 relative bg-white/85 backdrop-blur-md border border-white/20 px-2 py-0.5 rounded-full shadow-sm">
                        <Image
                          src={getImageUrl(primaryNetwork.logo_path, 'w92')}
                          alt={primaryNetwork.name}
                          fill
                          sizes="56px"
                          className="object-contain p-1"
                        />
                      </div>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full glass-tier-2 text-[11px] font-semibold text-[var(--md-sys-color-on-surface)]">
                        {primaryNetwork.name}
                      </span>
                    )
                  )}
                  <span className="px-2.5 py-0.5 rounded-full glass-tier-2 text-[11px] font-semibold text-[var(--md-sys-color-primary)] flex items-center gap-1 tabular-nums">
                    <span className="material-symbols-rounded text-[14px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                    {typeof show.vote_average === 'number' ? show.vote_average.toFixed(1) : 'N/A'} TMDB
                    {imdbRating && ` · IMDb ${imdbRating}`}
                    {traktRating && ` · Trakt ${traktRating}`}
                  </span>
                  {tvRating && (
                    <span className="px-2.5 py-0.5 rounded-full glass-tier-2 text-[11px] font-semibold text-[var(--md-sys-color-on-surface)]">
                      {tvRating}
                    </span>
                  )}
                  {show.status && (
                    <span className="px-2.5 py-0.5 rounded-full glass-tier-2 text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                      {show.status}
                    </span>
                  )}
                </div>

                <div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight leading-tight">
                    {show.name}
                  </h1>
                  <p className="mt-1 text-[13px] sm:text-[14px] text-[var(--md-sys-color-on-surface-variant)]">
                    {show.first_air_date?.split('-')[0] || 'TBA'}
                    {show.genres?.length > 0 && ` · ${show.genres.slice(0, 3).map((g: any) => g.name).join(' · ')}`}
                    {bingeDuration && ` · ${bingeDuration}`}
                  </p>
                </div>
              </div>
              </div>

                <div className="bp-hero-copy flex flex-wrap items-start gap-2">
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
          </section>

          <div className="flex flex-col gap-4">
            <ShowProgress
              showId={show.id}
              totalEpisodes={show.number_of_episodes || 0}
              mediaType="tv"
              nextEpisodeAirDate={show.next_episode_to_air?.air_date}
            />
            {show.next_episode_to_air && <NextEpisodeCard nextEpisode={show.next_episode_to_air} />}
            <PreviouslyOnCard showId={show.id} />
            <section className="flex flex-col gap-3">
              <h2 className="text-[18px] font-semibold text-[var(--md-sys-color-on-surface)]">Seasons &amp; Episodes</h2>
              <SeasonAccordion showId={show.id} seasons={show.seasons || []} />
            </section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <aside className="lg:col-span-4 lg:sticky lg:top-6 flex flex-col gap-5">
              <ShowRatingBar showId={show.id} />
              {show.created_by && show.created_by.length > 0 && <ShowrunnerCard createdBy={show.created_by} />}
              <WatchProviders providersData={show["watch/providers"]} />
              <YouTubeAutoLinker
                mediaType="tv"
                tmdbId={show.id}
                title={show.name}
                originalTitle={show.original_name}
                originalLanguage={show.original_language}
                year={show.first_air_date?.split('-')[0]}
                runtimeMinutes={show.episode_run_time?.[0]}
                episodeCount={show.number_of_episodes}
              />
              <ShowPlaylistsManager showId={show.id} />
            </aside>

            <div className="lg:col-span-8 flex flex-col gap-7 min-w-0">
              <div className="glass-tier-1 rounded-[2rem] p-5 sm:p-6">
                <OverviewText initialText={finalOverview} language={show.original_language} type="show" title={show.name} />
              </div>
              <ShowCatalogExtras
                showId={show.id}
                title={show.name}
                tagline={show.tagline}
                originalName={show.original_name}
                originalLanguage={show.original_language}
                isAnime={isAnime}
              />
            </div>
          </div>
        </div>
      </div>
    </DynamicThemeProvider>
  );
}

import Image from 'next/image';
import { notFound } from 'next/navigation';
import { getPersonDetails } from '@/lib/tmdb';
import { getImageUrl } from '@/lib/utils';
import BackButton from '@/components/BackButton';
import DetailNavActions from '@/components/DetailNavActions';
import CatalogLoadError from '@/components/CatalogLoadError';
import ShowCard from '@/components/ShowCard';
import type { Metadata } from 'next';

export const revalidate = 86400;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  try {
    const person = await getPersonDetails(id);
    if (!person?.name) return { title: 'Person' };
    const description = (person.biography || `Filmography for ${person.name} on BingePulse.`).slice(0, 160);
    return {
      title: person.name,
      description,
      openGraph: {
        title: `${person.name} | BingePulse`,
        description,
        images: person.profile_path ? [{ url: `https://image.tmdb.org/t/p/w500${person.profile_path}` }] : undefined,
      },
    };
  } catch {
    return { title: 'Person' };
  }
}

export default async function PersonDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let person: any;
  try {
    person = await getPersonDetails(id);
    if (!person || !person.id) notFound();
  } catch (err) {
    if (String(err).includes('404')) notFound();
    return <CatalogLoadError title="Could not load this person" />;
  }

  const profileUrl = getImageUrl(person.profile_path, 'h632');
  const rawCredits = Array.isArray(person.combined_credits?.cast) ? person.combined_credits.cast : [];
  const seenKeys = new Set<string>();
  const credits = rawCredits.filter((c: any) => {
    const key = `${c.media_type || 'tv'}-${c.id}`;
    if (seenKeys.has(key)) return false;
    seenKeys.add(key);
    return true;
  });

  const knownFor = credits
    .toSorted((a: any, b: any) => (b.vote_count || 0) - (a.vote_count || 0))
    .slice(0, 10);

  const filmography = credits.toSorted((a: any, b: any) => {
    const dateA = a.release_date || a.first_air_date || '';
    const dateB = b.release_date || b.first_air_date || '';
    return dateB.localeCompare(dateA);
  });

  return (
    <div className="min-h-screen pb-nav">
      <div className="max-w-7xl mx-auto px-4 md:px-8 pt-[max(1rem,env(safe-area-inset-top))] md:pt-6 flex flex-col gap-7">
        {/* Liquid Glass Profile Hero */}
        <section className="relative glass-tier-1 rounded-[2rem] p-5 pt-16 sm:p-8 sm:pt-20 flex flex-col sm:flex-row gap-6 items-center sm:items-end">
          <BackButton />
          <DetailNavActions />

          <div className="w-32 h-48 sm:w-40 sm:h-60 flex-shrink-0 rounded-[1rem] overflow-hidden shadow-2xl relative glass-tier-2">
            {person.profile_path ? (
              <Image
                src={profileUrl}
                alt={person.name}
                fill
                sizes="(max-width: 640px) 128px, 160px"
                className="object-cover"
                priority
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">
                <span className="material-symbols-rounded text-[40px]">person</span>
              </div>
            )}
          </div>

          <div className="flex flex-col flex-1 text-center sm:text-left min-w-0 gap-2">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] leading-tight">
              {person.name}
            </h1>
            {person.known_for_department && (
              <p className="text-[13px] font-semibold text-[var(--md-sys-color-primary)]">
                {person.known_for_department}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
              {person.birthday && (
                <span className="px-3 py-1 rounded-full glass-tier-2 text-[12px] font-medium text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                  Born {person.birthday}
                </span>
              )}
              {person.place_of_birth && (
                <span className="px-3 py-1 rounded-full glass-tier-2 text-[12px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                  {person.place_of_birth}
                </span>
              )}
            </div>
          </div>
        </section>

        {person.biography && (
          <section className="glass-tier-1 rounded-[2rem] p-6">
            <h2 className="text-[20px] font-semibold text-[var(--md-sys-color-on-surface)] mb-3">Biography</h2>
            <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed line-clamp-6">
              {person.biography}
            </p>
          </section>
        )}

        {knownFor.length > 0 && (
          <section className="flex flex-col gap-4">
            <h2 className="text-[20px] font-semibold text-[var(--md-sys-color-on-surface)]">Known For</h2>
            <div className="flex overflow-x-auto gap-4 pb-2 snap-x snap-mandatory hide-scrollbar">
              {knownFor.map((credit: any) => (
                <ShowCard key={`${credit.id}-${credit.credit_id}`} show={credit} />
              ))}
            </div>
          </section>
        )}

        {filmography.length > 0 && (
          <section className="flex flex-col gap-4">
            <h2 className="text-[20px] font-semibold text-[var(--md-sys-color-on-surface)]">Filmography</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {filmography.map((credit: any) => (
                <ShowCard key={`${credit.id}-${credit.credit_id}`} show={credit} className="w-full" />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

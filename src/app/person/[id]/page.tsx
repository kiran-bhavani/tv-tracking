import Image from 'next/image';
import { notFound } from 'next/navigation';
import { getPersonDetails } from '@/lib/tmdb';
import { getImageUrl } from '@/lib/utils';
import BackButton from '@/components/BackButton';
import ShowCard from '@/components/ShowCard';

export const revalidate = 86400;

export default async function PersonDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let person: any;
  try {
    person = await getPersonDetails(id);
    if (!person || !person.id) notFound();
  } catch {
    notFound();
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
    <div className="min-h-screen bg-background pb-28 md:pb-12">
      <div className="sticky top-0 z-40 bg-background/90 backdrop-blur-md pt-safe px-4 py-3 flex items-center border-b border-border">
        <div className="max-w-7xl mx-auto w-full flex items-center gap-3">
          <BackButton className="p-2 rounded-full hover:bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] transition-colors" />
          <h1 className="text-lg font-bold truncate">{person.name}</h1>
        </div>
      </div>

      <div className="max-w-7xl mx-auto">
        <div className="px-6 py-6 flex flex-col sm:flex-row gap-6 items-center sm:items-start border-b border-border">
          <div className="w-32 h-48 flex-shrink-0 rounded-xl overflow-hidden shadow-2xl relative bg-[var(--md-sys-color-surface-container-highest)] border border-border">
            {person.profile_path ? (
              <Image
                src={profileUrl}
                alt={person.name}
                fill
                sizes="128px"
                className="object-cover"
                priority
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">
                No Photo
              </div>
            )}
          </div>

          <div className="flex flex-col flex-1 text-center sm:text-left">
            <h2 className="text-2xl font-black text-[var(--md-sys-color-on-surface)] leading-tight mb-1">
              {person.name}
            </h2>
            <p className="text-sm font-bold text-[var(--md-sys-color-primary)] mb-3">
              {person.known_for_department}
            </p>

            {person.birthday && (
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mb-1">
                <span className="font-bold text-[var(--md-sys-color-on-surface)]/70">Born:</span>{' '}
                {person.birthday}
              </p>
            )}
            {person.place_of_birth && (
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                <span className="font-bold text-[var(--md-sys-color-on-surface)]/70">Place:</span>{' '}
                {person.place_of_birth}
              </p>
            )}
          </div>
        </div>

        {person.biography && (
          <div className="px-6 py-6 border-b border-border">
            <h3 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] mb-3">Biography</h3>
            <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed line-clamp-6">
              {person.biography}
            </p>
          </div>
        )}

        {knownFor.length > 0 && (
          <div className="py-6 border-b border-border">
            <h3 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] px-6 mb-4">Known For</h3>
            <div className="flex overflow-x-auto gap-4 px-6 snap-x snap-mandatory hide-scrollbar">
              {knownFor.map((credit: any) => (
                <ShowCard key={`${credit.id}-${credit.credit_id}`} show={credit} />
              ))}
            </div>
          </div>
        )}

        {filmography.length > 0 && (
          <div className="py-6 px-6">
            <h3 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] mb-4">Filmography</h3>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-4 justify-items-center">
              {filmography.map((credit: any) => (
                <ShowCard key={`${credit.id}-${credit.credit_id}`} show={credit} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

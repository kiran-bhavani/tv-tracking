import Image from 'next/image';
import Link from 'next/link';
import { getImageUrl } from '@/lib/utils';

interface ShowCardProps {
  show: {
    id: number;
    name?: string;
    title?: string;
    media_type?: 'tv' | 'movie';
    type?: 'tv' | 'movie';
    poster_path: string | null;
    vote_average?: number;
    first_air_date?: string;
    release_date?: string;
    overview?: string;
  };
  featured?: boolean;
  rank?: number;
  className?: string;
}

export default function ShowCard({ show, rank, className = '' }: ShowCardProps) {
  const imageUrl = getImageUrl(show.poster_path || '', 'w342');
  const displayName = show.name || show.title || 'Untitled';
  const isMovie = show.media_type === 'movie' || show.type === 'movie' || !!show.title;
  const linkPath = isMovie ? `/movie/${show.id}` : `/show/${show.id}`;

  const releaseDate = show.first_air_date || show.release_date;
  const parsedYear = releaseDate ? new Date(releaseDate).getFullYear() : null;
  const year = parsedYear && !Number.isNaN(parsedYear) ? parsedYear : null;
  const rating = typeof show.vote_average === 'number' && show.vote_average > 0 ? show.vote_average.toFixed(1) : null;

  return (
    <Link
      href={linkPath}
      data-focusable="true"
      className={`group flex flex-col flex-shrink-0 snap-start active:scale-[0.98] transition-transform ${
        className || 'w-[144px] sm:w-[164px]'
      }`}
    >
      {/* Pure-Art 2:3 Poster Frame */}
      <div className="relative w-full aspect-[2/3] rounded-[18px] overflow-hidden bg-[var(--md-sys-color-surface-container-highest)] specular-card shadow-md group-hover:shadow-xl transition-all">
        <Image
          src={imageUrl}
          alt={displayName}
          fill
          className="object-cover transition-transform duration-500 group-hover:scale-105"
          sizes="(max-width: 640px) 150px, 180px"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent opacity-60 group-hover:opacity-30 transition-opacity" />

        {typeof rank === 'number' && (
          <div className="absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-black/70 backdrop-blur-md border border-white/15 font-display font-extrabold text-xs text-white shadow">
            #{rank}
          </div>
        )}

        {rating && (
          <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded-lg bg-black/65 backdrop-blur-md border border-white/15 font-mono-tech text-[10px] font-bold text-amber-300 flex items-center gap-0.5">
            <span className="material-symbols-rounded text-[11px]" style={{ fontVariationSettings: "'FILL' 1" }}>
              star
            </span>
            {rating}
          </div>
        )}
      </div>

      {/* Clean Metadata Below Artwork */}
      <div className="pt-2 px-0.5 min-w-0">
        <h3 className="font-semibold text-[13px] leading-snug text-[var(--md-sys-color-on-surface)] line-clamp-1 group-hover:text-[var(--md-sys-color-primary)] transition-colors">
          {displayName}
        </h3>
        <p className="font-mono-tech text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 truncate">
          {year ? `${year} · ` : ''}
          {isMovie ? 'Movie' : 'Series'}
        </p>
      </div>
    </Link>
  );
}

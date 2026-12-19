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
      className={`group glass-tier-1 rounded-[1.5rem] p-2.5 flex flex-col gap-2.5 flex-shrink-0 snap-start hover:-translate-y-1 hover:bg-white/10 liquid-spring ${
        className || 'w-[154px] sm:w-[176px]'
      }`}
    >
      {/* Concentric 2:3 Poster Frame */}
      <div className="relative w-full aspect-[2/3] rounded-[1rem] overflow-hidden bg-[var(--md-sys-color-surface-container-highest)]">
        <Image
          src={imageUrl}
          alt={displayName}
          fill
          className="object-cover transition-transform duration-500 group-hover:scale-105"
          sizes="(max-width: 640px) 160px, 200px"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent opacity-60 group-hover:opacity-30 transition-opacity" />

        {typeof rank === 'number' && (
          <div
            className={`absolute top-2 left-2 w-8 h-8 rounded-full glass-tier-2 flex items-center justify-center text-[13px] font-bold tabular-nums ${
              rank === 1 ? 'text-[var(--md-sys-color-primary)]' : 'text-[var(--md-sys-color-on-surface)]'
            }`}
          >
            {rank}
          </div>
        )}

        {rating && (
          <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full glass-tier-2 text-[11px] font-semibold text-[var(--md-sys-color-primary)] tabular-nums flex items-center gap-0.5">
            <span className="material-symbols-rounded text-[12px]" style={{ fontVariationSettings: "'FILL' 1" }}>
              star
            </span>
            {rating}
          </div>
        )}
      </div>

      {/* Clean Metadata Below Artwork */}
      <div className="px-1 pb-0.5 min-w-0">
        <h3 className="font-semibold text-[14px] leading-snug text-[var(--md-sys-color-on-surface)] line-clamp-1 group-hover:text-[var(--md-sys-color-primary)] transition-colors">
          {displayName}
        </h3>
        <div className="flex items-center justify-between mt-0.5 text-[12px] text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
          <span className="truncate">{year ? `${year}` : isMovie ? 'Movie' : 'Series'}</span>
          <span className="text-[11px] font-medium opacity-80">{isMovie ? 'Movie' : 'TV'}</span>
        </div>
      </div>
    </Link>
  );
}

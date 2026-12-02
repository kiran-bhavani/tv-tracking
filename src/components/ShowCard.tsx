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
  className?: string;
}

export default function ShowCard({ show, className = '' }: ShowCardProps) {
  const imageUrl = getImageUrl(show.poster_path || '');
  const displayName = show.name || show.title;
  const isMovie = show.media_type === 'movie' || show.type === 'movie' || !!show.title;
  const linkPath = isMovie ? `/movie/${show.id}` : `/show/${show.id}`;
  
  const releaseDate = show.first_air_date || show.release_date;
  const year = releaseDate ? new Date(releaseDate).getFullYear() : null;

  return (
    <Link 
      href={linkPath} 
      className={`block flex-shrink-0 relative rounded-[var(--radius-lg)] overflow-hidden aspect-[2/3] snap-center bg-[var(--md-sys-color-surface-container-low)] shadow-md hover:shadow-lg transition-shadow group border border-[var(--md-sys-color-outline-variant)]/30 ${className || 'w-[140px] sm:w-[160px]'}`}
    >
      <Image
        src={imageUrl}
        alt={displayName || 'Unknown'}
        fill
        className="object-cover transition-transform duration-500 group-hover:scale-105"
        sizes="(max-width: 640px) 160px, 176px"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent flex flex-col justify-end p-3">
        <h3 className="font-medium text-white text-[14px] leading-[20px] drop-shadow-md line-clamp-2 mb-1">
          {displayName}
        </h3>
        
        <div className="flex flex-wrap items-center gap-1.5 mb-2">
          {year && (
            <span className="text-[11px] font-medium text-white/90 bg-white/20 px-1.5 py-0.5 rounded-[4px]">
              {year}
            </span>
          )}
          <span className="text-[11px] font-medium text-white/90 bg-white/20 px-1.5 py-0.5 rounded-[4px] uppercase">
            {isMovie ? 'Movie' : 'TV'}
          </span>
          <span className="text-[var(--md-sys-color-primary)] font-bold drop-shadow-md text-[12px] ml-auto flex items-center gap-0.5">
            <span className="material-symbols-rounded text-[14px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
            {show.vote_average?.toFixed(1) || 'N/A'}
          </span>
        </div>
        
        {show.overview && (
          <p className="text-[11px] text-white/70 line-clamp-2 leading-[16px]">
            {show.overview}
          </p>
        )}
      </div>
    </Link>
  );
}

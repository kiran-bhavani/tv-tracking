interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * BingePulse "Liquid Amber" emblem: Obsidian backdrop, System Amber play mark, and warm gold pulse wave.
 */
export default function BrandMark({ size = 36, className = '' }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="bp-amber" x1="12" y1="10" x2="52" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF9F0A" />
          <stop offset="100%" stopColor="#FFC688" />
        </linearGradient>
        <linearGradient id="bp-gold-pulse" x1="10" y1="32" x2="54" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFDDBB" stopOpacity="0.92" />
          <stop offset="50%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#FF9F0A" stopOpacity="0.95" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="#0D0E13" />
      <rect x="1" y="1" width="62" height="62" rx="17" stroke="white" strokeOpacity="0.18" strokeWidth="1.5" />
      <path
        d="M22 17.5C22 15.8 23.9 14.8 25.3 15.7L47.5 29.8C48.8 30.6 48.8 32.5 47.5 33.4L25.3 47.5C23.9 48.4 22 47.4 22 45.7V17.5Z"
        fill="url(#bp-amber)"
      />
      <path
        d="M11 33H21.5L26 24.5L31.5 40.5L36.5 28.5L40 33H53"
        stroke="url(#bp-gold-pulse)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

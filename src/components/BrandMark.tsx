interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * BingePulse "Liquid Amber" emblem: Obsidian canvas with a sculpted System Amber
 * rounded play mark and smooth pulse cutout, matching the app icon at small UI sizes.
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
      className={`rounded-[22%] ${className}`}
    >
      <defs>
        <radialGradient id="bp-bg-glow" cx="50%" cy="48%" r="52%">
          <stop offset="0%" stopColor="#FF9F0A" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#0D0E13" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="bp-liquid-amber" x1="16" y1="12" x2="50" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD296" />
          <stop offset="45%" stopColor="#FF9F0A" />
          <stop offset="100%" stopColor="#E06D00" />
        </linearGradient>
        <mask id="bp-pulse-cutout">
          <rect width="64" height="64" fill="white" />
          <path
            d="M14 33.5H21.5C23.5 33.5 24.5 25 27.5 25C30.5 25 32 39 35.5 39C38.5 39 39.5 32 43.5 32H46"
            stroke="black"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </mask>
      </defs>
      <rect width="64" height="64" fill="#0D0E13" />
      <rect width="64" height="64" fill="url(#bp-bg-glow)" />
      <g mask="url(#bp-pulse-cutout)">
        <path
          d="M19 16.8C19 13.8 22.3 12 24.9 13.6L48.7 28.8C51 30.3 51 33.7 48.7 35.2L24.9 50.4C22.3 52 19 50.2 19 47.2V16.8Z"
          fill="url(#bp-liquid-amber)"
        />
      </g>
    </svg>
  );
}

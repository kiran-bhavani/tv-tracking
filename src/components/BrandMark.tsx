interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * BingePulse Night Ink emblem: charcoal tile with a soft slate pulse line.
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
      <rect width="64" height="64" rx="14" fill="#0C0E12" />
      <path
        d="M10 34H20.5L25 22L32.5 44L38 30H54"
        stroke="#D7E0E6"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

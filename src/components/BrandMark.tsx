interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * BingePulse Night Ink emblem: navy tile with a simple ice-blue pulse line.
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
      <rect width="64" height="64" rx="14" fill="#08111F" />
      <path
        d="M10 34H20.5L25 22L32.5 44L38 30H54"
        stroke="#7DD3FC"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

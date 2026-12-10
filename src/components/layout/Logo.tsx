import { useId } from 'react';
import { cn } from '@/lib/cn';

/** The app mark: a trending-up line on petrol with a marigold starting point. */
export function Logo({ className }: { className?: string }) {
  // Unique per instance: the sidebar copy is display:none on phones, and a
  // gradient that lives in a hidden svg would not paint the header copy.
  const gradientId = useId();
  return (
    <svg
      viewBox="0 0 512 512"
      aria-hidden
      className={cn('h-9 w-9 shrink-0 rounded-[28%]', className)}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2c969f" />
          <stop offset="1" stopColor="#082b33" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" fill={`url(#${gradientId})`} />
      <g
        fill="none"
        stroke="#fff"
        strokeWidth="46"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M124 322 L210 236 L276 302 L388 190" />
        <path d="M309 190 L388 190 L388 269" />
      </g>
      <circle cx="124" cy="322" r="36" fill="#fbc445" />
    </svg>
  );
}

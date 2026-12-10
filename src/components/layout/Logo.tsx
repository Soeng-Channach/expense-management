import { cn } from '@/lib/cn';

/** The app mark: a rising line on petrol with a marigold starting point. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 512 512"
      aria-hidden
      className={cn('h-9 w-9 shrink-0 rounded-[28%]', className)}
    >
      <rect width="512" height="512" className="fill-brand-900 dark:fill-brand-700" />
      <g
        fill="none"
        stroke="#fff"
        strokeWidth="52"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M148 360 L252 300 L360 176" />
        <path d="M284 198 L360 176 L346 254" />
      </g>
      <circle cx="148" cy="360" r="30" className="fill-accent-400" />
    </svg>
  );
}

type Props = {
  /** Sizing utilities for the SVG. Defaults to a 32px mark. */
  className?: string;
  /** Provide an accessible name when the mark stands alone without a wordmark. */
  label?: string;
};

/**
 * Final ASETA mark — fractional circle / round-up geometry. Decorative by
 * default because the headers pair it with the "ASETA" wordmark.
 */
export function AsetaLogo({ className = 'size-8', label }: Props) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <rect width="64" height="64" rx="16" fill="var(--logo-emerald)" />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M30 16C39.9411 16 48 24.0589 48 34C48 43.9411 39.9411 52 30 52C20.0589 52 12 43.9411 12 34C12 24.0589 20.0589 16 30 16ZM30 23L25.6 33.5H34.4L30 23ZM24.1 37L18.2 51H41.8L35.9 37H24.1Z"
        fill="var(--logo-ivory)"
      />
      <path
        d="M35.27 12.85A24.8 24.8 0 0 1 51.75 32.48A20.2 20.2 0 0 0 35.27 12.85Z"
        fill="var(--logo-amber)"
      />
    </svg>
  );
}

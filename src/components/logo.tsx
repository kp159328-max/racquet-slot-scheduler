export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="14" className="fill-ball" />
      <circle cx="32" cy="32" r="18" className="fill-arena" />
      <path
        d="M18 22c8 4 8 16 0 20M46 22c-8 4-8 16 0 20"
        fill="none"
        strokeWidth="3"
        strokeLinecap="round"
        className="stroke-ball"
      />
    </svg>
  );
}

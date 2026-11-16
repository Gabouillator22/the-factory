export function SkynetMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <svg
        aria-label="SKYNET"
        role="img"
        viewBox="0 0 40 40"
        className="h-9 w-9 shrink-0"
      >
        <rect
          x="1"
          y="1"
          width="38"
          height="38"
          rx="13"
          fill="var(--logo-surface)"
          stroke="var(--logo-border)"
        />
        <path
          d="M12 14.5c1.8-2.2 4-3.3 6.8-3.3 4.6 0 8 2.5 8 6 0 2.7-1.9 4.5-5.7 5.6l-3.2.9c-1.8.5-2.6 1.2-2.6 2.2 0 1.1 1.1 1.8 2.9 1.8 2.3 0 4.2-.9 5.9-2.6"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="28" cy="14" r="2" fill="var(--accent)" />
      </svg>
      {!compact && (
        <div>
          <div className="text-sm font-extrabold tracking-[.22em]">SKYNET</div>
          <div className="label mt-1">Intelligence sortante</div>
        </div>
      )}
    </div>
  );
}

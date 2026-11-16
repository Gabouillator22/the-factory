export function Skeleton({ className = "" }: { className?: string }) { return <div className={`animate-pulse rounded-xl bg-white/[.08] ${className}`} aria-hidden="true" />; }
export function SkeletonKPI({ count = 4 }: { count?: number }) { return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: count }, (_, index) => <Skeleton key={index} className="h-24" />)}</div>; }
export function SkeletonTable({ rows = 6, columns = 5 }: { rows?: number; columns?: number }) { return <div className="space-y-2">{Array.from({ length: rows }, (_, row) => <div key={row} className="grid gap-3 rounded-xl border border-white/[.06] p-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>{Array.from({ length: columns }, (_, column) => <Skeleton key={column} className="h-4" />)}</div>)}</div>; }
export function SkeletonChart({ className = "h-72" }: { className?: string }) { return <Skeleton className={className} />; }
export function SkeletonCard({ className = "h-40" }: { className?: string }) { return <Skeleton className={className} />; }


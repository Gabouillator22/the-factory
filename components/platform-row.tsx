import Link from 'next/link';

export function PlatformRow({ piece }: { piece: any }) {
  const platform = String(piece.platform?.[0] || 'email');
  return <Link className="platform-row" data-platform={platform} href={`/content/${piece.id}`}><span className="platform-row-main"><strong>{piece.title || 'Untitled content'}</strong><small>{platform} · {piece.format}</small></span><span className="status-chip">{piece.status}</span></Link>;
}

export function PlatformDots({ counts }: { counts?: Record<string, number> }) {
  return <span className="platform-dots">{Object.entries(counts || {}).map(([platform, count]) => <span className="platform-dot" data-platform={platform} title={`${platform}: ${count}`} key={platform}>{count}</span>)}</span>;
}

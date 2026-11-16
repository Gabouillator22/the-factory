'use client';

import useSWR from 'swr';
import Link from 'next/link';
import { ChevronRight, FileText } from 'lucide-react';
import { Breadcrumbs } from './breadcrumbs';
import { EmptyState, Skeleton } from './ui';

type Beat = { name?: string; point?: string; cues?: string[] };
type ShootPiece = {
  id: string; title: string | null; status: string; platform: string[]; format: string;
  hookText?: string | null; hookCandidatesJson?: unknown;
  coreIdea?: { angle?: string; resolution?: string; beats?: Beat[] } | null;
  ctaText?: string | null; cta?: { text?: string | null; keyword?: string | null; promise?: string | null } | null;
  scripts?: { body?: string | null }[];
};
const queueUrl = '/api/production?status=ready_to_shoot&status=to_shoot';
const fetcher = async (url: string) => {
  const response = await fetch(url);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || 'Could not load the shoot queue');
  return body;
};

function hooksFor(piece: ShootPiece): string[] {
  const candidates = Array.isArray(piece.hookCandidatesJson) ? piece.hookCandidatesJson : [];
  const hooks = candidates.map((candidate: any) => typeof candidate?.text === 'string' ? candidate.text.trim() : '').filter(Boolean);
  if (hooks.length) return [...new Set(hooks)];
  return piece.hookText?.trim() ? [piece.hookText.trim()] : [];
}

export default function ProductionShoot() {
  const { data, error, isLoading, mutate } = useSWR(queueUrl, fetcher);
  const pieces: ShootPiece[] = data?.pieces || [];

  return <div className="production-shoot-page">
    <Breadcrumbs items={[{ label: 'Production', href: '/production' }, { label: 'Shoot' }]} />
    <div className="page-head"><div><h1>Shoot mode</h1><p className="muted">Ready-to-shoot content.</p></div>{!isLoading && !error && <span className="filter-count">{pieces.length} pieces</span>}</div>
    {isLoading ? <div className="shoot-loading"><Skeleton /><Skeleton /><Skeleton /></div>
      : error ? <div className="shoot-error" role="alert"><p>{error.message || 'Could not load the shoot queue.'}</p><button className="button" onClick={() => void mutate()}>Try again</button></div>
      : !pieces.length ? <EmptyState title="No content is ready to shoot" message="Move a piece to “Ready to shoot” in the pipeline and it will appear here." />
      : <div className="idea-list">{pieces.map((piece) => {
        const rowHooks = hooksFor(piece);
        const hasPieceScript = Boolean(piece.scripts?.some((script) => script.body?.trim()));
        return <article className="glass idea-list-row shoot-idea-row" key={piece.id}>
          <Link className="idea-main" href={`/content/${piece.id}`}>
            <div className="idea-title-line"><h3>{piece.title || 'Untitled content'}</h3><ChevronRight size={16} /></div>
            <p>{piece.hookText || rowHooks[0] || 'Open to review this shoot brief.'}</p>
            <div className="idea-meta"><span className="status">Ready to shoot</span><span>{piece.platform.join(' · ')}</span><span>{piece.format.replaceAll('_', ' ')}</span>{hasPieceScript && <span className="shoot-row-script"><FileText size={12} /> Script</span>}</div>
          </Link>
        </article>;
      })}</div>}
  </div>;
}


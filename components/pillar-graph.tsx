'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Network, X } from 'lucide-react';

type Piece = { id: string; title?: string | null; platform?: string[]; format?: string; status?: string };
type GraphNode = { id: string; kind: 'pillar' | 'platform' | 'piece'; platform?: string; piece?: Piece; x: number; y: number; radius?: number };
type Position = GraphNode & { x: number; y: number };

const platformStyles: Record<string, { color: string; glow: string }> = {
  instagram: { color: 'var(--ui-color-d6487a)', glow: 'rgba(168,85,247,.30)' }, youtube: { color: 'var(--ui-color-e5484d)', glow: 'rgba(229,72,77,.24)' },
  linkedin: { color: 'var(--ui-color-3b82c4)', glow: 'rgba(59,130,196,.26)' }, tiktok: { color: 'var(--ui-color-2dd9cc)', glow: 'rgba(45,217,204,.22)' },
  x: { color: '#888', glow: 'rgba(255,255,255,.10)' }, email: { color: '#888', glow: 'rgba(255,255,255,.10)' },
};
const laneOrder = ['instagram', 'youtube', 'tiktok', 'x', 'linkedin', 'email'];
const statusLabels: Record<string, string> = {
  idea: 'Idea', idea_validated: 'Idea validated', writing: 'Writing', backlog: 'Backlog', scripted: 'Scripted', script_validated: 'Script approved', script_approved: 'Script approved',
  to_shoot: 'Ready to shoot', ready_to_shoot: 'Ready to shoot', shot: 'Shot', in_edit: 'Ready to edit', ready_to_edit: 'Ready to edit', editing: 'Editing',
  edited: 'Ready to post', in_review: 'Ready to post', ready_to_post: 'Ready to post', approved: 'Ready to post', scheduled: 'Ready to post', posted: 'Posted', analyzed: 'Analyzed', recycled: 'Recycled',
};
function platformOf(piece: Piece) { return String(piece.platform?.[0] || 'email').toLowerCase(); }
function humanStatus(status?: string) { return statusLabels[status || ''] || String(status || 'Idea').replaceAll('_', ' '); }
function formatLabel(format?: string) { return String(format || 'Content').replaceAll('_', ' '); }
function typeLabel(format?: string) { return ({ short: 'Reel', carousel_designed: 'Carousel', carousel_thread: 'Carousel', x_thread: 'Thread', tweet: 'Post', youtube_long: 'YouTube', linkedin_post: 'LinkedIn', newsletter: 'Newsletter' } as Record<string, string>)[String(format || '')] || formatLabel(format); }
function platformLabel(platform: string) { return platform === 'x' ? 'X' : platform.charAt(0).toUpperCase() + platform.slice(1); }

export default function PillarGraph({ pillarId, pillarTitle: initialTitle }: { pillarId: string; pillarTitle?: string }) {
  const [open, setOpen] = useState(false); const [pieces, setPieces] = useState<Piece[]>([]); const [pillarTitle, setPillarTitle] = useState(initialTitle || 'Pillar'); const [loading, setLoading] = useState(false);
  async function openGraph() {
    setOpen(true); if (pieces.length || loading) return; setLoading(true);
    try { const response = await fetch(`/api/pillars/${pillarId}`); const data = await response.json(); if (data.pillar?.title) setPillarTitle(data.pillar.title); setPieces(data.pillar?.pieces || []); } finally { setLoading(false); }
  }
  return <><button className="button" type="button" onClick={() => void openGraph()}><Network size={15} /> Graph view</button>{open && <PillarGraphOverlay pillarTitle={pillarTitle} pieces={pieces} loading={loading} onClose={() => setOpen(false)} />}</>;
}

function PillarGraphOverlay({ pillarTitle, pieces, loading, onClose }: { pillarTitle: string; pieces: Piece[]; loading: boolean; onClose: () => void }) {
  const svgRef = useRef<SVGSVGElement>(null); const [size, setSize] = useState({ width: 1200, height: 800 }); const [positions, setPositions] = useState<Position[]>([]);
  const [selectedPlatform, setSelectedPlatform] = useState<string | null>(null); const [selected, setSelected] = useState<Piece | null>(null); const [tooltip, setTooltip] = useState<{ title: string; detail: string; x: number; y: number } | null>(null); const [drawerData, setDrawerData] = useState<any>(null);
  const cache = useRef(new Map<string, any>()); const overrides = useRef(new Map<string, { x: number; y: number }>()); const drag = useRef<{ node: GraphNode; moved: boolean; startX: number; startY: number } | null>(null); const didDrag = useRef(false);

  useEffect(() => { const previousOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); }; document.addEventListener('keydown', onKey); return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', onKey); }; }, [onClose]);
  useEffect(() => { const resize = () => setSize({ width: window.innerWidth, height: window.innerHeight }); resize(); window.addEventListener('resize', resize); return () => window.removeEventListener('resize', resize); }, []);

  const graph = useMemo(() => {
    const grouped = new Map<string, Piece[]>(); for (const piece of pieces) { const platform = platformOf(piece); grouped.set(platform, [...(grouped.get(platform) || []), piece]); }
    const groups = laneOrder.filter((platform) => grouped.has(platform)).map((id) => ({ id, pieces: grouped.get(id) || [] })); const active = groups.find((group) => group.id === selectedPlatform);
    if (active) {
      const root: GraphNode = { id: `platform-${active.id}`, kind: 'platform', platform: active.id, x: size.width / 2, y: Math.max(300, size.height * .48), radius: 52 };
      const pieceNodes: GraphNode[] = []; const ringSize = 12; const ringGap = Math.min(126, Math.max(95, Math.min(size.width, size.height) * .13));
      active.pieces.forEach((piece, index) => { const ring = Math.floor(index / ringSize); const inRing = index % ringSize; const count = Math.min(ringSize, active.pieces.length - ring * ringSize); const angle = -Math.PI / 2 + (inRing / Math.max(1, count)) * Math.PI * 2; const radius = ringGap + ring * ringGap; pieceNodes.push({ id: piece.id, kind: 'piece', platform: active.id, piece, x: root.x + Math.cos(angle) * radius, y: root.y + Math.sin(angle) * radius }); });
      return { groups, nodes: [root, ...pieceNodes], links: pieceNodes.map((node) => ({ source: root.id, target: node.id })) };
    }
    const root: GraphNode = { id: 'pillar', kind: 'pillar', x: size.width / 2, y: Math.max(135, size.height * .18) }; const platformY = Math.max(330, size.height * .42);
    const platformNodes: GraphNode[] = groups.map((group, index) => { const x = size.width * ((index + 1) / (groups.length + 1)); return { id: `platform-${group.id}`, kind: 'platform', platform: group.id, x, y: platformY, radius: 18 }; });
    const pieceNodes: GraphNode[] = [];
    groups.forEach((group, groupIndex) => {
      const platformNode = platformNodes[groupIndex];
      const ringSize = 8;
      group.pieces.forEach((piece, pieceIndex) => {
        const ring = Math.floor(pieceIndex / ringSize);
        const inRing = pieceIndex % ringSize;
        const count = Math.min(ringSize, group.pieces.length - ring * ringSize);
        const angle = -Math.PI / 2 + (inRing / Math.max(1, count)) * Math.PI * 2 + groupIndex * .18;
        const radius = 46 + ring * 25;
        pieceNodes.push({ id: piece.id, kind: 'piece', platform: group.id, piece, x: platformNode.x + Math.cos(angle) * radius, y: platformNode.y + Math.sin(angle) * radius });
      });
    });
    return {
      groups,
      nodes: [root, ...platformNodes, ...pieceNodes],
      links: [...platformNodes.map((node) => ({ source: root.id, target: node.id })), ...pieceNodes.map((node) => ({ source: `platform-${node.platform}`, target: node.id }))],
    };
  }, [pieces, selectedPlatform, size.width, size.height]);

  useEffect(() => { if (loading) return; const started = performance.now(); let frame = 0; const animate = (now: number) => { const elapsed = (now - started) / 1000; setPositions(graph.nodes.map((node, index) => { const override = overrides.current.get(node.id); const baseX = override?.x ?? node.x; const baseY = override?.y ?? node.y; const drift = node.kind === 'piece' ? Math.sin(elapsed * 1.1 + index * .45) * 1.3 : Math.sin(elapsed * .7 + index) * .6; return { ...node, x: baseX, y: baseY + drift }; })); frame = requestAnimationFrame(animate); }; setPositions(graph.nodes.map((node) => ({ ...node }))); frame = requestAnimationFrame(animate); return () => cancelAnimationFrame(frame); }, [graph, loading]);
  useEffect(() => { if (!selected) { setDrawerData(null); return; } const cached = cache.current.get(selected.id); if (cached) { setDrawerData(cached); return; } let cancelled = false; fetch(`/api/pieces/${selected.id}`).then((response) => response.json()).then((data) => { if (!cancelled) { cache.current.set(selected.id, data); setDrawerData(data); } }); return () => { cancelled = true; }; }, [selected]);

  const byId = new Map(positions.map((node) => [node.id, node])); const root = byId.get(selectedPlatform ? `platform-${selectedPlatform}` : 'pillar');
  function point(event: React.PointerEvent) { const rect = svgRef.current?.getBoundingClientRect(); return rect ? { x: event.clientX - rect.left, y: event.clientY - rect.top } : { x: event.clientX, y: event.clientY }; }
  function startDrag(event: React.PointerEvent, node: GraphNode) { event.stopPropagation(); const p = point(event); didDrag.current = false; drag.current = { node, moved: false, startX: p.x, startY: p.y }; }
  function moveDrag(event: React.PointerEvent) { if (!drag.current) return; const p = point(event); const activeDrag = drag.current; if (Math.hypot(p.x - activeDrag.startX, p.y - activeDrag.startY) > 5) { activeDrag.moved = true; didDrag.current = true; } overrides.current.set(activeDrag.node.id, { x: p.x, y: p.y }); setPositions((current) => current.map((node) => node.id === activeDrag.node.id ? { ...node, x: p.x, y: p.y } : node)); }
  function clickNode(node: GraphNode) { if (didDrag.current) return; if (node.kind === 'pillar') { setSelected(null); setSelectedPlatform(null); } else if (node.kind === 'platform') { setSelected(null); setSelectedPlatform(node.platform || null); } else setSelected(node.piece || null); }
  function showTooltip(event: React.PointerEvent, title: string, detail: string) { const p = point(event); setTooltip({ title, detail, x: Math.min(size.width - 290, p.x + 16), y: Math.min(size.height - 100, p.y + 16) }); }

  return <div className="pillar-graph-overlay" role="dialog" aria-modal="true" aria-label="Pillar graph" onClick={() => setSelected(null)}>
    <div className="pillar-graph-toolbar"><div><p className="eyebrow">PILLAR GRAPH</p><strong>{pillarTitle}</strong><span className="pillar-graph-level">{selectedPlatform ? `${platformLabel(selectedPlatform)} · contents` : 'Pillar · platforms'}</span></div><div className="pillar-graph-toolbar-actions">{selectedPlatform && <button className="button" type="button" onClick={() => setSelectedPlatform(null)}>← All platforms</button>}<button className="icon-button graph-close" type="button" onClick={onClose} aria-label="Close graph"><X size={20} /></button></div></div>
    {loading ? <div className="pillar-graph-empty">Loading graph…</div> : <motion.svg key={selectedPlatform || 'all-platforms'} ref={svgRef} className="pillar-graph-svg" initial={{ opacity: .72, scale: .96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: .55, ease: [0.22, 1, 0.36, 1] }} style={{ transformOrigin: '50% 42%' }} onPointerMove={moveDrag} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onClick={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
      <defs><filter id="pillar-graph-glow"><feGaussianBlur stdDeviation="7" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
      {graph.links.map((link) => { const source = byId.get(link.source); const target = byId.get(link.target); if (!source || !target) return null; return <line key={`${link.source}-${link.target}`} x1={source.x} y1={source.y} x2={target.x} y2={target.y} className="pillar-graph-link" />; })}
      {positions.filter((node) => node.kind !== 'piece').map((node) => { const platform = node.platform || 'email'; const style = node.kind === 'pillar' ? { color: 'var(--ui-color-20e6e2)', glow: 'rgba(32,230,226,.22)' } : platformStyles[platform] || platformStyles.email; const group = graph.groups.find((item) => item.id === platform); const radius = node.kind === 'pillar' ? 30 : node.radius || 84; return <g key={node.id} transform={`translate(${node.x},${node.y})`} className="pillar-graph-node pillar-graph-group-node" onPointerDown={(event) => startDrag(event, node)} onClick={(event) => { event.stopPropagation(); clickNode(node); }} onPointerMove={(event) => showTooltip(event, node.kind === 'pillar' ? pillarTitle : `${platformLabel(platform)} platform`, node.kind === 'pillar' ? 'Pillar · click to reset' : `${group?.pieces.length || 0} contents · click to open`)} onPointerLeave={() => setTooltip(null)}>
          <circle r={radius + (node.kind === 'pillar' ? 12 : 8)} fill={style.glow} opacity=".52" filter="url(#pillar-graph-glow)" /><circle r={radius} fill={node.kind === 'pillar' ? 'var(--ui-color-111d25)' : 'var(--ui-color-0d1015)'} stroke={style.color} strokeWidth={node.kind === 'pillar' ? 2.5 : 2} /><text y={node.kind === 'pillar' ? 50 : -5} textAnchor="middle" className={node.kind === 'pillar' ? 'pillar-graph-label root' : 'pillar-graph-label platform'}>{node.kind === 'pillar' ? pillarTitle : platformLabel(platform)}</text>{node.kind === 'platform' && <text y="17" textAnchor="middle" className="pillar-graph-count">{group?.pieces.length || 0} contents · click to open</text>}
        </g>; })}
      {positions.filter((node) => node.kind === 'piece').map((node) => { const piece = node.piece; if (!piece) return null; const style = platformStyles[platformOf(piece)] || platformStyles.email; return <g key={node.id} transform={`translate(${node.x},${node.y})`} className="pillar-graph-node" onPointerDown={(event) => startDrag(event, node)} onClick={(event) => { event.stopPropagation(); clickNode(node); }} onPointerMove={(event) => showTooltip(event, piece.title || 'Untitled content', `${humanStatus(piece.status)} · ${platformLabel(platformOf(piece))} · ${typeLabel(piece.format)}`)} onPointerLeave={() => setTooltip(null)}><circle r="16" fill={style.glow} opacity=".75" /><circle r="9" fill="var(--ui-color-0b0b0c)" stroke={style.color} strokeWidth="1.8" /><text y="25" textAnchor="middle" className="pillar-graph-label piece">{typeLabel(piece.format)}</text></g>; })}
      {!pieces.length && <text x={size.width / 2} y={size.height * .72} textAnchor="middle" className="pillar-graph-empty-svg">No content yet · create the first piece or run the Waterfall</text>}
    </motion.svg>}
    {tooltip && <div className="pillar-graph-tooltip" style={{ left: tooltip.x, top: tooltip.y }}><strong>{tooltip.title}</strong><span>{tooltip.detail}</span></div>}
    <AnimatePresence>{selected && <motion.aside className="insight-drawer pillar-graph-drawer" initial={{ x: 500 }} animate={{ x: 0 }} exit={{ x: 500 }} transition={{ type: 'spring', damping: 28, stiffness: 280 }} onClick={(event) => event.stopPropagation()}><button className="icon-button" type="button" onClick={() => setSelected(null)} aria-label="Close content preview"><X size={18} /></button><p className="eyebrow">CONTENT PREVIEW</p><h2>{drawerData?.title || selected.title || 'Untitled content'}</h2><p className="muted">{platformLabel(platformOf(selected))} · {typeLabel(selected.format)} · {humanStatus(selected.status)}</p><div className="pillar-graph-drawer-grid">{[['Angle', drawerData?.angle], ['Who', drawerData?.who], ['Pain', drawerData?.pain], ['Why', drawerData?.why]].map(([label, value]) => <div key={String(label)}><span className="eyebrow">{label}</span><p>{value || 'Not defined'}</p></div>)}</div><div className="pillar-graph-drawer-section"><span className="eyebrow">HOOK</span><p>{drawerData?.hookText || drawerData?.hook?.text || 'No hook linked'}</p></div><div className="pillar-graph-drawer-section"><span className="eyebrow">LATEST SCRIPT</span><p>{drawerData?.scripts?.[0]?.body ? `${drawerData.scripts[0].body.slice(0, 200)}${drawerData.scripts[0].body.length > 200 ? '…' : ''}` : 'No script yet'}</p></div><Link className="button primary" href={`/content/${selected.id}`}>Expand to full page →</Link></motion.aside>}</AnimatePresence>
  </div>;
}

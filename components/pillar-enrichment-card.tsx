'use client';
import { useFormats } from '../lib/use-formats';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowUpRight, Check, Pencil, Plus, Sparkles, RefreshCw, Target, AlertTriangle, Compass, List, BookOpen, Zap, X } from 'lucide-react';
import JsonTextEditor from './json-text-editor';
import ViewportBackdrop from './viewport-backdrop';
import MenuSelect from './menu-select';
import { CONTENT_CREATION_STATUS_OPTIONS } from '../lib/piece-status-options';
import AiCharging from './ui/ai-charging';

type Enrichment = any;

type SourcePiece = { id: string; title: string | null; notesText: string | null; angle: string | null };

export default function PillarEnrichmentCard({ pillarId, initial, initialEnrichedAt, sourcePieces = [] }: { pillarId: string; initial: Enrichment | null; initialEnrichedAt: string | null; sourcePieces?: SourcePiece[] }) {
  const router = useRouter();
  const [enrichment, setEnrichment] = useState<Enrichment | null>(initial);
  const [savedEnrichment, setSavedEnrichment] = useState<Enrichment | null>(initial);
  const [enrichedAt, setEnrichedAt] = useState<string | null>(initialEnrichedAt);
  const [steer, setSteer] = useState('');
  const [busy, setBusy] = useState(false);
  const [showSteer, setShowSteer] = useState(false);
  const [editing, setEditing] = useState(false);
  const [seed, setSeed] = useState<{ kind: string; title: string; detail: string } | null>(null);
  const [seedTitle, setSeedTitle] = useState('');
  const [seedIdea, setSeedIdea] = useState('');
  const fm = useFormats();
  const formatsByPlatform: Record<string, string[]> = Object.fromEntries(Object.entries(fm.map).map(([p, list]) => [p, list.map((f) => f.slug)]));
  const formatLabels: Record<string, string> = {}; for (const f of fm.formats) formatLabels[f.slug] ||= f.label;
  const [seedPlatform, setSeedPlatform] = useState('instagram');
  const [seedFormat, setSeedFormat] = useState('short');
  const [seedStatus, setSeedStatus] = useState('idea');
  const [seedBusy, setSeedBusy] = useState(false);
  const [createdSeedSources, setCreatedSeedSources] = useState<string[]>([]);

  function seedSource(kind: string, title: string) {
    return `${kind}: ${title}`;
  }

  function isSeedUsed(kind: string, title: string) {
    const source = seedSource(kind, title);
    return createdSeedSources.includes(source) || sourcePieces.some((piece) =>
      [piece.notesText, piece.angle].some((text) => {
        const normalized = text?.trimStart();
        return normalized === source || normalized?.startsWith(`${source}\n`);
      }),
    );
  }

  function openSeed(kind: string, title: string, detail = '') {
    setSeed({ kind, title, detail });
    setSeedTitle(title);
    setSeedIdea([`${kind}: ${title}`, detail].filter(Boolean).join('\n\n'));
    setSeedPlatform('instagram'); setSeedFormat('short'); setSeedStatus('idea');
  }

  async function createIdea() {
    if (!seed || !seedTitle.trim() || seedBusy) return;
    const source = seedSource(seed.kind, seed.title);
    setSeedBusy(true);
    const startedAt = new Date(Date.now() - 5000).toISOString();
    try {
      const response = await fetch('/api/pieces', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pillarId, title: seedTitle.trim(), idea: seedIdea, platform: seedPlatform, format: seedFormat, status: seedStatus }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not create this content idea');
      setCreatedSeedSources((current) => current.includes(source) ? current : [...current, source]);
      setSeed(null); router.refresh();
      toast.success('Content idea created and linked to this pillar', { action: { label: 'Open', onClick: () => router.push(`/content/${result.id}`) } });
    } catch (error) {
      // A connection can drop after the database commit. Confirm the write before
      // inviting another click, otherwise a retry can create a duplicate idea.
      try {
        const params = new URLSearchParams({ pillarId, title: seedTitle.trim(), createdAfter: startedAt });
        const recovery = await fetch(`/api/pieces?${params.toString()}`);
        const recovered = recovery.ok ? await recovery.json() : null;
        const created = recovered?.items?.find((piece: any) => piece.title === seedTitle.trim() && piece.pillarId === pillarId);
        if (created) {
          setCreatedSeedSources((current) => current.includes(source) ? current : [...current, source]);
          setSeed(null); router.refresh();
          toast.success('Content idea was saved and linked to this pillar', { action: { label: 'Open', onClick: () => router.push(`/content/${created.id}`) } });
          return;
        }
      } catch { /* Keep the original failure message if recovery is also offline. */ }
      toast.error(error instanceof Error ? error.message : 'Could not create this content idea');
    }
    finally { setSeedBusy(false); }
  }

  async function run() {
    setBusy(true);
    try {
      const response = await fetch(`/api/pillars/${pillarId}/enrich`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ steer }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Enrichment failed');
      setEnrichment(data.enrichment); setSavedEnrichment(data.enrichment); setEnrichedAt(data.enrichedAt); setShowSteer(false); setSteer('');
      toast.success('Pillar enriched');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Enrichment failed'); } finally { setBusy(false); }
  }

  async function saveCorrections() {
    setBusy(true);
    try {
      const response = await fetch(`/api/pillars/${pillarId}/enrich`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ enrichment }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save pillar corrections');
      setEnrichment(data.enrichment); setSavedEnrichment(data.enrichment); setEnrichedAt(data.enrichedAt); setEditing(false);
      toast.success('Pillar analysis corrections saved');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not save pillar corrections'); }
    finally { setBusy(false); }
  }

  if (!enrichment) {
    return (
      <section className="glass">
        <p className="eyebrow">AI ENRICHMENT</p>
        <h2>Push this pillar deeper</h2>
        <p className="muted" style={{ marginBottom: 12 }}>The AI will map the bigger picture, 10 to 15 sub-topics, 6 to 12 angles, the ICP collision, the hook territory and a novelty check. The waterfall and the writer read from it.</p>
        <button className="button primary" disabled={busy} onClick={run}><Sparkles size={14} /> {busy ? 'Thinking (about 30 s)…' : 'Enrich pillar'}</button>
        <AiCharging active={busy} label="Building the pillar thinking map" className="pillar-ai-placeholder ai-charge-block"><div /></AiCharging>
      </section>
    );
  }

  const e = enrichment;
  const flags: string[] = [];
  if (e.novelty?.is_worth_producing === false) flags.push('Not worth producing');
  if (e.novelty?.is_new === false) flags.push('Parity play');

  return (
    <section className="glass">
      <div className="section-head">
        <div>
          <p className="eyebrow">AI ENRICHMENT{enrichedAt ? ` · ${new Date(enrichedAt).toISOString().slice(0, 10)}` : ''}</p>
          <h2>Thinking map</h2>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {!editing && <><button className="button" onClick={() => setEditing(true)}><Pencil size={14} /> Correct analysis</button><button className="button" onClick={() => setShowSteer((v) => !v)}>Steer</button><button className="button" disabled={busy} onClick={run}><RefreshCw size={14} /> {busy ? 'Thinking…' : 'Re-enrich'}</button></>}
        </div>
      </div>
      {showSteer && <label className="modal-field" style={{ marginTop: 10 }}>Steer the next run<textarea value={steer} onChange={(event) => setSteer(event.target.value)} placeholder="Focus on agencies in services, lean on the hiring angle, cut the generic AI framing…" /></label>}
      <AiCharging active={busy && !editing} label="Refreshing the pillar thinking map" className="pillar-ai-output ai-charge-block">
      {editing ? <><p className="analysis-edit-note">Correct the AI’s wording or interpretation. Your changes are saved to this pillar and remain in its thinking map.</p><JsonTextEditor value={enrichment} onChange={setEnrichment} /><div className="analysis-edit-actions"><button className="button primary" onClick={saveCorrections} disabled={busy}><Check size={14} /> {busy ? 'Saving…' : 'Save corrections'}</button><button className="button" onClick={() => { setEnrichment(savedEnrichment); setEditing(false); }} disabled={busy}><X size={14} /> Cancel</button></div></> : <>
      {flags.length > 0 && <p className="muted" style={{ color: 'var(--ui-color-f3b23e)', marginTop: 10 }}><AlertTriangle size={14} /> {flags.join(' · ')}{e.novelty?.why_not ? ` · ${e.novelty.why_not}` : ''}</p>}

      <div style={{ marginTop: 16 }}>
        <strong style={{ fontSize: 15 }}>{e.thesis}</strong>
        <p className="muted" style={{ marginTop: 8 }}>{e.bigger_picture} {e.why_now}</p>
      </div>

      <div style={{ marginTop: 20, display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
        <div><p className="eyebrow"><Target size={12} /> ICP COLLISION</p>
          <ul style={{ paddingLeft: 16, margin: '8px 0', lineHeight: 1.5 }}>
            <li><small>Who</small> {e.icp_collision?.who_exactly}</li>
            <li><small>Moment</small> {e.icp_collision?.moment_of_pain}</li>
            <li><small>Current belief</small> {e.icp_collision?.current_belief}</li>
            <li><small>Current cost</small> {e.icp_collision?.current_cost}</li>
          </ul>
        </div>
        <div><p className="eyebrow"><AlertTriangle size={12} /> PAIN POINTS ({e.pain_points?.length || 0})</p>
          <div className="pillar-seed-list">{(e.pain_points || []).map((p: any, i: number) => <button type="button" className={`pillar-seed-list-item${isSeedUsed('Pain point', p.pain) ? ' is-used' : ''}`} key={i} onClick={() => openSeed('Pain point', p.pain, [p.visible_signs, p.severity && `Severity: ${p.severity}`].filter(Boolean).join('\n'))}><span>{p.pain}{isSeedUsed('Pain point', p.pain) && <small className="pillar-seed-used-label">Used in content</small>}<small>{p.visible_signs} · {p.severity}</small></span><Plus size={14} aria-hidden="true" /></button>)}</div>
        </div>
        <div><p className="eyebrow"><Zap size={12} /> ENEMIES</p>
          <div className="pillar-seed-list">{(e.enemies || []).map((x: string, i: number) => <button type="button" className={`pillar-seed-list-item${isSeedUsed('Contrarian take', x) ? ' is-used' : ''}`} key={i} onClick={() => openSeed('Contrarian take', x)}><span>{x}{isSeedUsed('Contrarian take', x) && <small className="pillar-seed-used-label">Used in content</small>}</span><Plus size={14} aria-hidden="true" /></button>)}</div>
        </div>
      </div>

      <div style={{ marginTop: 20 }}>
        <p className="eyebrow"><Compass size={12} /> ANGLES ({e.angles?.length || 0})</p>
        <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', marginTop: 8 }}>
          {(e.angles || []).map((a: any, i: number) => <button type="button" className={`pillar-seed-card${isSeedUsed('Angle', a.name) ? ' is-used' : ''}`} key={i} onClick={() => openSeed('Angle', a.name, [a.promise, a.type && `Approach: ${a.type}`, a.best_for?.length && `Useful for: ${a.best_for.join(', ')}`].filter(Boolean).join('\n'))} aria-label={`${isSeedUsed('Angle', a.name) ? 'Used angle' : 'Create content idea from angle'}: ${a.name}`}>
            <strong>{a.name}</strong>{isSeedUsed('Angle', a.name) && <span className="pillar-seed-used-label">Used in content</span>}<br /><small className="muted">{a.type} · {(a.best_for || []).join(', ')}</small><p style={{ margin: '6px 0 0' }}>{a.promise}</p>
            <span className="pillar-seed-action"><Plus size={12} /> Make this an idea</span>
          </button>)}
        </div>
      </div>

      <div style={{ marginTop: 20, display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
        <div><p className="eyebrow"><List size={12} /> SUB-TOPICS ({e.sub_topics?.length || 0})</p>
          <div className="pillar-seed-list">{(e.sub_topics || []).map((x: string, i: number) => <button type="button" className={`pillar-seed-list-item${isSeedUsed('Sub-topic', x) ? ' is-used' : ''}`} key={i} onClick={() => openSeed('Sub-topic', x)}><span>{x}{isSeedUsed('Sub-topic', x) && <small className="pillar-seed-used-label">Used in content</small>}</span><Plus size={14} aria-hidden="true" /></button>)}</div>
        </div>
        <div><p className="eyebrow"><Zap size={12} /> HOOK TERRITORY ({e.hook_territory?.length || 0})</p>
          <div className="pillar-seed-list">{(e.hook_territory || []).map((x: string, i: number) => <button type="button" className={`pillar-seed-list-item${isSeedUsed('Hook territory', x) ? ' is-used' : ''}`} key={i} onClick={() => openSeed('Hook territory', x)}><span>{x}{isSeedUsed('Hook territory', x) && <small className="pillar-seed-used-label">Used in content</small>}</span><Plus size={14} aria-hidden="true" /></button>)}</div>
        </div>
      </div>

      {(e.frameworks?.length > 0 || e.proof_directions?.length > 0) && <div style={{ marginTop: 20, display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
        {e.frameworks?.length > 0 && <div><p className="eyebrow"><BookOpen size={12} /> FRAMEWORKS</p><div className="pillar-seed-list">{e.frameworks.map((x: string, i: number) => <button type="button" className={`pillar-seed-list-item${isSeedUsed('Framework', x) ? ' is-used' : ''}`} key={i} onClick={() => openSeed('Framework', x)}><span>{x}{isSeedUsed('Framework', x) && <small className="pillar-seed-used-label">Used in content</small>}</span><Plus size={14} aria-hidden="true" /></button>)}</div></div>}
        {e.proof_directions?.length > 0 && <div><p className="eyebrow">PROOF DIRECTIONS</p><div className="pillar-seed-list">{e.proof_directions.map((x: string, i: number) => <button type="button" className={`pillar-seed-list-item${isSeedUsed('Proof direction', x) ? ' is-used' : ''}`} key={i} onClick={() => openSeed('Proof direction', x)}><span>{x}{isSeedUsed('Proof direction', x) && <small className="pillar-seed-used-label">Used in content</small>}</span><Plus size={14} aria-hidden="true" /></button>)}</div></div>}
      </div>}

      <div style={{ marginTop: 20, padding: 12, background: 'rgba(255,255,255,.03)', borderRadius: 8 }}>
        <p className="eyebrow">NOVELTY CHECK</p>
        <p style={{ margin: '6px 0' }}><small>Most say</small> {e.novelty?.what_most_say}</p>
        <p style={{ margin: '6px 0' }}><small>The shift</small> {e.novelty?.the_shift}</p>
        <p style={{ margin: '6px 0' }}><small>Content potential</small> ~{e.content_potential?.estimated_pieces} pieces · TOFU: {e.content_potential?.funnel_mix?.TOFU} · MOFU: {e.content_potential?.funnel_mix?.MOFU} · BOFU: {e.content_potential?.funnel_mix?.BOFU}</p>
      </div>
      </>}
      </AiCharging>
      {seed && <ViewportBackdrop className="pipeline-action-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !seedBusy) setSeed(null); }}>
        <section className="pipeline-action-dialog pipeline-create-dialog pillar-seed-dialog" role="dialog" aria-modal="true" aria-labelledby="pillar-seed-title">
          <header><div><p className="eyebrow">FROM {seed.kind.toUpperCase()} · PILLAR BRIEF</p><h2 id="pillar-seed-title">Shape this into an idea</h2></div><button type="button" className="icon-button" onClick={() => setSeed(null)} aria-label="Close" disabled={seedBusy}><X size={17} /></button></header>
          <p className="muted">This creates a new content piece. Existing ideas and pillar brief text remain unchanged.</p>
          <label>Working title<input value={seedTitle} onChange={(event) => setSeedTitle(event.target.value)} autoFocus /></label>
          <label>Idea / starting notes<textarea value={seedIdea} onChange={(event) => setSeedIdea(event.target.value)} rows={5} /></label>
          <div className="pipeline-create-fields">
            <label>Platform<MenuSelect value={seedPlatform} ariaLabel="Idea platform" className="pipeline-action-select" options={Object.keys(formatsByPlatform).map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1), color: ({ instagram: 'var(--ui-color-d6487a)', youtube: 'var(--ui-color-e5484d)', x: 'var(--ui-color-a7aaa7)', linkedin: 'var(--ui-color-3b82c4)', tiktok: 'var(--ui-color-2dd9cc)', email: 'var(--ui-color-8ca78e)' } as Record<string, string>)[value] }))} onChange={(value) => { setSeedPlatform(value); setSeedFormat(formatsByPlatform[value][0]); }} /></label>
            <label>Content type<MenuSelect value={seedFormat} ariaLabel="Idea content type" className="pipeline-action-select" options={formatsByPlatform[seedPlatform].map((value) => ({ value, label: formatLabels[value] || value }))} onChange={setSeedFormat} /></label>
            <label>Starting status<MenuSelect value={seedStatus} ariaLabel="Idea starting status" className="pipeline-action-select" options={CONTENT_CREATION_STATUS_OPTIONS} onChange={setSeedStatus} /></label>
          </div>
          <footer><button type="button" className="button" onClick={() => setSeed(null)} disabled={seedBusy}>Cancel</button><button type="button" className="button primary" onClick={() => void createIdea()} disabled={seedBusy || !seedTitle.trim()}>{seedBusy ? 'Creating…' : <><Plus size={15} /> Create content idea <ArrowUpRight size={14} /></>}</button></footer>
        </section>
      </ViewportBackdrop>}
    </section>
  );
}


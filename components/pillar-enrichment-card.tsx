'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowUpRight, Check, Pencil, Plus, Sparkles, RefreshCw, Target, AlertTriangle, Compass, List, BookOpen, Zap, X } from 'lucide-react';
import JsonTextEditor from './json-text-editor';
import ViewportBackdrop from './viewport-backdrop';
import MenuSelect from './menu-select';

type Enrichment = any;

const formatsByPlatform: Record<string, string[]> = {
  instagram: ['short', 'carousel_designed', 'caviar', 'yapping', 'broll_tofu'], youtube: ['youtube_long', 'short'],
  x: ['tweet', 'x_thread'], linkedin: ['linkedin_post', 'carousel_thread'], tiktok: ['short', 'caviar', 'yapping', 'broll_tofu'], email: ['newsletter'],
};
const formatLabels: Record<string, string> = { short: 'Reel / short video', carousel_designed: 'Designed carousel', carousel_thread: 'Thread-style carousel', tweet: 'Single post', x_thread: 'Thread', youtube_long: 'Long-form video', linkedin_post: 'LinkedIn post', newsletter: 'Newsletter', caviar: 'Caviar', yapping: 'Talking-head / yap', broll_tofu: 'B-roll / voiceover' };
const statusOptions = [
  { value: 'idea', label: 'Idea', color: '#C9A84C' }, { value: 'writing', label: 'Writing', color: '#D88949' },
  { value: 'scripted', label: 'Scripted', color: '#5B9BD5' }, { value: 'ready_to_shoot', label: 'Ready to shoot', color: '#55A980' },
  { value: 'shot', label: 'Shot', color: '#3F9E9A' }, { value: 'ready_to_edit', label: 'Ready to edit', color: '#A77AC4' }, { value: 'editing', label: 'Editing', color: '#D2769D' },
];

export default function PillarEnrichmentCard({ pillarId, initial, initialEnrichedAt }: { pillarId: string; initial: Enrichment | null; initialEnrichedAt: string | null }) {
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
  const [seedPlatform, setSeedPlatform] = useState('instagram');
  const [seedFormat, setSeedFormat] = useState('short');
  const [seedStatus, setSeedStatus] = useState('idea');
  const [seedBusy, setSeedBusy] = useState(false);

  function openSeed(kind: string, title: string, detail = '') {
    setSeed({ kind, title, detail });
    setSeedTitle(title);
    setSeedIdea([`${kind}: ${title}`, detail].filter(Boolean).join('\n\n'));
    setSeedPlatform('instagram'); setSeedFormat('short'); setSeedStatus('idea');
  }

  async function createIdea() {
    if (!seedTitle.trim() || seedBusy) return;
    setSeedBusy(true);
    try {
      const response = await fetch('/api/pieces', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pillarId, title: seedTitle.trim(), idea: seedIdea, platform: seedPlatform, format: seedFormat, status: seedStatus }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not create this content idea');
      setSeed(null); router.refresh();
      toast.success('Content idea created and linked to this pillar', { action: { label: 'Open', onClick: () => router.push(`/content/${result.id}`) } });
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not create this content idea'); }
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
      <section className="glass-card">
        <p className="eyebrow">AI ENRICHMENT</p>
        <h2>Push this pillar deeper</h2>
        <p className="muted" style={{ marginBottom: 12 }}>The AI will map the bigger picture, 10 to 15 sub-topics, 6 to 12 angles, the ICP collision, the hook territory and a novelty check. The waterfall and the writer read from it.</p>
        <button className="button primary" disabled={busy} onClick={run}><Sparkles size={14} /> {busy ? 'Thinking (about 30 s)…' : 'Enrich pillar'}</button>
      </section>
    );
  }

  const e = enrichment;
  const flags: string[] = [];
  if (e.novelty?.is_worth_producing === false) flags.push('Not worth producing');
  if (e.novelty?.is_new === false) flags.push('Parity play');

  return (
    <section className="glass-card">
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
      {editing ? <><p className="analysis-edit-note">Correct the AI’s wording or interpretation. Your changes are saved to this pillar and remain in its thinking map.</p><JsonTextEditor value={enrichment} onChange={setEnrichment} /><div className="analysis-edit-actions"><button className="button primary" onClick={saveCorrections} disabled={busy}><Check size={14} /> {busy ? 'Saving…' : 'Save corrections'}</button><button className="button" onClick={() => { setEnrichment(savedEnrichment); setEditing(false); }} disabled={busy}><X size={14} /> Cancel</button></div></> : <>
      {flags.length > 0 && <p className="muted" style={{ color: '#f3b23e', marginTop: 10 }}><AlertTriangle size={14} /> {flags.join(' · ')}{e.novelty?.why_not ? ` · ${e.novelty.why_not}` : ''}</p>}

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
          <div className="pillar-seed-list">{(e.pain_points || []).map((p: any, i: number) => <button type="button" className="pillar-seed-list-item" key={i} onClick={() => openSeed('Pain point', p.pain, [p.visible_signs, p.severity && `Severity: ${p.severity}`].filter(Boolean).join('\n'))}><span>{p.pain}<small>{p.visible_signs} · {p.severity}</small></span><Plus size={14} aria-hidden="true" /></button>)}</div>
        </div>
        <div><p className="eyebrow"><Zap size={12} /> ENEMIES</p>
          <div className="pillar-seed-list">{(e.enemies || []).map((x: string, i: number) => <button type="button" className="pillar-seed-list-item" key={i} onClick={() => openSeed('Contrarian take', x)}><span>{x}</span><Plus size={14} aria-hidden="true" /></button>)}</div>
        </div>
      </div>

      <div style={{ marginTop: 20 }}>
        <p className="eyebrow"><Compass size={12} /> ANGLES ({e.angles?.length || 0})</p>
        <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', marginTop: 8 }}>
          {(e.angles || []).map((a: any, i: number) => <button type="button" className="pillar-seed-card" key={i} onClick={() => openSeed('Angle', a.name, [a.promise, a.type && `Approach: ${a.type}`, a.best_for?.length && `Useful for: ${a.best_for.join(', ')}`].filter(Boolean).join('\n'))} aria-label={`Create a content idea from angle: ${a.name}`}>
            <strong>{a.name}</strong><br /><small className="muted">{a.type} · {(a.best_for || []).join(', ')}</small><p style={{ margin: '6px 0 0' }}>{a.promise}</p>
            <span className="pillar-seed-action"><Plus size={12} /> Make this an idea</span>
          </button>)}
        </div>
      </div>

      <div style={{ marginTop: 20, display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
        <div><p className="eyebrow"><List size={12} /> SUB-TOPICS ({e.sub_topics?.length || 0})</p>
          <div className="pillar-seed-list">{(e.sub_topics || []).map((x: string, i: number) => <button type="button" className="pillar-seed-list-item" key={i} onClick={() => openSeed('Sub-topic', x)}><span>{x}</span><Plus size={14} aria-hidden="true" /></button>)}</div>
        </div>
        <div><p className="eyebrow"><Zap size={12} /> HOOK TERRITORY ({e.hook_territory?.length || 0})</p>
          <div className="pillar-seed-list">{(e.hook_territory || []).map((x: string, i: number) => <button type="button" className="pillar-seed-list-item" key={i} onClick={() => openSeed('Hook territory', x)}><span>{x}</span><Plus size={14} aria-hidden="true" /></button>)}</div>
        </div>
      </div>

      {(e.frameworks?.length > 0 || e.proof_directions?.length > 0) && <div style={{ marginTop: 20, display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
        {e.frameworks?.length > 0 && <div><p className="eyebrow"><BookOpen size={12} /> FRAMEWORKS</p><div className="pillar-seed-list">{e.frameworks.map((x: string, i: number) => <button type="button" className="pillar-seed-list-item" key={i} onClick={() => openSeed('Framework', x)}><span>{x}</span><Plus size={14} aria-hidden="true" /></button>)}</div></div>}
        {e.proof_directions?.length > 0 && <div><p className="eyebrow">PROOF DIRECTIONS</p><div className="pillar-seed-list">{e.proof_directions.map((x: string, i: number) => <button type="button" className="pillar-seed-list-item" key={i} onClick={() => openSeed('Proof direction', x)}><span>{x}</span><Plus size={14} aria-hidden="true" /></button>)}</div></div>}
      </div>}

      <div style={{ marginTop: 20, padding: 12, background: 'rgba(255,255,255,.03)', borderRadius: 8 }}>
        <p className="eyebrow">NOVELTY CHECK</p>
        <p style={{ margin: '6px 0' }}><small>Most say</small> {e.novelty?.what_most_say}</p>
        <p style={{ margin: '6px 0' }}><small>The shift</small> {e.novelty?.the_shift}</p>
        <p style={{ margin: '6px 0' }}><small>Content potential</small> ~{e.content_potential?.estimated_pieces} pieces · TOFU: {e.content_potential?.funnel_mix?.TOFU} · MOFU: {e.content_potential?.funnel_mix?.MOFU} · BOFU: {e.content_potential?.funnel_mix?.BOFU}</p>
      </div>
      </>}
      {seed && <ViewportBackdrop className="pipeline-action-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !seedBusy) setSeed(null); }}>
        <section className="pipeline-action-dialog pipeline-create-dialog pillar-seed-dialog" role="dialog" aria-modal="true" aria-labelledby="pillar-seed-title">
          <header><div><p className="eyebrow">FROM {seed.kind.toUpperCase()} · PILLAR BRIEF</p><h2 id="pillar-seed-title">Shape this into an idea</h2></div><button type="button" className="icon-button" onClick={() => setSeed(null)} aria-label="Close" disabled={seedBusy}><X size={17} /></button></header>
          <p className="muted">This creates a new content piece. Existing ideas and pillar brief text remain unchanged.</p>
          <label>Working title<input value={seedTitle} onChange={(event) => setSeedTitle(event.target.value)} autoFocus /></label>
          <label>Idea / starting notes<textarea value={seedIdea} onChange={(event) => setSeedIdea(event.target.value)} rows={5} /></label>
          <div className="pipeline-create-fields">
            <label>Platform<MenuSelect value={seedPlatform} ariaLabel="Idea platform" className="pipeline-action-select" options={Object.keys(formatsByPlatform).map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1), color: ({ instagram: '#D6487A', youtube: '#E5484D', x: '#A7AAA7', linkedin: '#3B82C4', tiktok: '#2DD9CC', email: '#8CA78E' } as Record<string, string>)[value] }))} onChange={(value) => { setSeedPlatform(value); setSeedFormat(formatsByPlatform[value][0]); }} /></label>
            <label>Content type<MenuSelect value={seedFormat} ariaLabel="Idea content type" className="pipeline-action-select" options={formatsByPlatform[seedPlatform].map((value) => ({ value, label: formatLabels[value] || value }))} onChange={setSeedFormat} /></label>
            <label>Starting status<MenuSelect value={seedStatus} ariaLabel="Idea starting status" className="pipeline-action-select" options={statusOptions} onChange={setSeedStatus} /></label>
          </div>
          <footer><button type="button" className="button" onClick={() => setSeed(null)} disabled={seedBusy}>Cancel</button><button type="button" className="button primary" onClick={() => void createIdea()} disabled={seedBusy || !seedTitle.trim()}>{seedBusy ? 'Creating…' : <><Plus size={15} /> Create content idea <ArrowUpRight size={14} /></>}</button></footer>
        </section>
      </ViewportBackdrop>}
    </section>
  );
}

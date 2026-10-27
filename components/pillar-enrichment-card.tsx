'use client';
import { useState } from 'react';
import { toast } from 'sonner';
import { Sparkles, RefreshCw, Target, AlertTriangle, Compass, List, BookOpen, Zap } from 'lucide-react';

type Enrichment = any;

export default function PillarEnrichmentCard({ pillarId, initial, initialEnrichedAt }: { pillarId: string; initial: Enrichment | null; initialEnrichedAt: string | null }) {
  const [enrichment, setEnrichment] = useState<Enrichment | null>(initial);
  const [enrichedAt, setEnrichedAt] = useState<string | null>(initialEnrichedAt);
  const [steer, setSteer] = useState('');
  const [busy, setBusy] = useState(false);
  const [showSteer, setShowSteer] = useState(false);

  async function run() {
    setBusy(true);
    try {
      const response = await fetch(`/api/pillars/${pillarId}/enrich`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ steer }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Enrichment failed');
      setEnrichment(data.enrichment); setEnrichedAt(data.enrichedAt); setShowSteer(false); setSteer('');
      toast.success('Pillar enriched');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Enrichment failed'); } finally { setBusy(false); }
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
          <button className="button" onClick={() => setShowSteer((v) => !v)}>Steer</button>
          <button className="button" disabled={busy} onClick={run}><RefreshCw size={14} /> {busy ? 'Thinking…' : 'Re-enrich'}</button>
        </div>
      </div>
      {showSteer && <label className="modal-field" style={{ marginTop: 10 }}>Steer the next run<textarea value={steer} onChange={(event) => setSteer(event.target.value)} placeholder="Focus on agencies in services, lean on the hiring angle, cut the generic AI framing…" /></label>}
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
          <ul style={{ paddingLeft: 16, margin: '8px 0', lineHeight: 1.5 }}>
            {(e.pain_points || []).map((p: any, i: number) => <li key={i}><strong>{p.pain}</strong><br /><small className="muted">{p.visible_signs} · {p.severity}</small></li>)}
          </ul>
        </div>
        <div><p className="eyebrow"><Zap size={12} /> ENEMIES</p>
          <ul style={{ paddingLeft: 16, margin: '8px 0', lineHeight: 1.5 }}>{(e.enemies || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>
        </div>
      </div>

      <div style={{ marginTop: 20 }}>
        <p className="eyebrow"><Compass size={12} /> ANGLES ({e.angles?.length || 0})</p>
        <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', marginTop: 8 }}>
          {(e.angles || []).map((a: any, i: number) => <div key={i} style={{ padding: 10, background: 'rgba(255,255,255,.04)', borderRadius: 8 }}>
            <strong>{a.name}</strong><br /><small className="muted">{a.type} · {(a.best_for || []).join(', ')}</small><p style={{ margin: '6px 0 0' }}>{a.promise}</p>
          </div>)}
        </div>
      </div>

      <div style={{ marginTop: 20, display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
        <div><p className="eyebrow"><List size={12} /> SUB-TOPICS ({e.sub_topics?.length || 0})</p>
          <ul style={{ paddingLeft: 16, margin: '8px 0', lineHeight: 1.5 }}>{(e.sub_topics || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>
        </div>
        <div><p className="eyebrow"><Zap size={12} /> HOOK TERRITORY ({e.hook_territory?.length || 0})</p>
          <ul style={{ paddingLeft: 16, margin: '8px 0', lineHeight: 1.5 }}>{(e.hook_territory || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>
        </div>
      </div>

      {(e.frameworks?.length > 0 || e.proof_directions?.length > 0) && <div style={{ marginTop: 20, display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
        {e.frameworks?.length > 0 && <div><p className="eyebrow"><BookOpen size={12} /> FRAMEWORKS</p><ul style={{ paddingLeft: 16, margin: '8px 0', lineHeight: 1.5 }}>{e.frameworks.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>}
        {e.proof_directions?.length > 0 && <div><p className="eyebrow">PROOF DIRECTIONS</p><ul style={{ paddingLeft: 16, margin: '8px 0', lineHeight: 1.5 }}>{e.proof_directions.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>}
      </div>}

      <div style={{ marginTop: 20, padding: 12, background: 'rgba(255,255,255,.03)', borderRadius: 8 }}>
        <p className="eyebrow">NOVELTY CHECK</p>
        <p style={{ margin: '6px 0' }}><small>Most say</small> {e.novelty?.what_most_say}</p>
        <p style={{ margin: '6px 0' }}><small>The shift</small> {e.novelty?.the_shift}</p>
        <p style={{ margin: '6px 0' }}><small>Content potential</small> ~{e.content_potential?.estimated_pieces} pieces · TOFU: {e.content_potential?.funnel_mix?.TOFU} · MOFU: {e.content_potential?.funnel_mix?.MOFU} · BOFU: {e.content_potential?.funnel_mix?.BOFU}</p>
      </div>
    </section>
  );
}

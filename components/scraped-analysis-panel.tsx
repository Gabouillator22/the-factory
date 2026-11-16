'use client';

import { useState } from 'react';
import { Check, Pencil, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import JsonTextEditor from './json-text-editor';
import AiCharging from './ui/ai-charging';

type Analysis = {
  title?: string;
  bigIdea?: string;
  specificExample?: string;
  summary?: string;
  angle?: string;
  who?: string;
  audience?: string;
  pain?: string;
  why?: string;
  hook?: string;
  hookPattern?: string;
  contentFormats?: string[];
  keyClaims?: string[];
  cta?: string;
  recommendation?: string;
  confidence?: number;
};

export default function ScrapedAnalysisPanel({
  postId,
  initialAnalysis,
  analyzedAt,
  hasTranscript,
}: {
  postId: string;
  initialAnalysis: Analysis | null;
  analyzedAt: string | null;
  hasTranscript: boolean;
}) {
  const [analysis, setAnalysis] = useState<Analysis | null>(initialAnalysis);
  const [analyzed, setAnalyzed] = useState(Boolean(analyzedAt));
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Analysis | null>(initialAnalysis);

  async function runAnalysis() {
    setBusy(true);
    try {
      const response = await fetch(`/api/research/${postId}/analyze`, { method: 'POST' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not analyze post');
      setAnalysis(result.analysis);
      setDraft(result.analysis);
      setEditing(false);
      setAnalyzed(true);
      toast.success('Scraped content analyzed');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not analyze post');
    } finally {
      setBusy(false);
    }
  }

  async function saveAnalysis() {
    if (!draft) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/research/${postId}/analyze`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ analysis: draft }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save analysis');
      setAnalysis(result.analysis); setDraft(result.analysis); setEditing(false);
      toast.success('Analysis corrections saved');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not save analysis'); }
    finally { setBusy(false); }
  }

  return (
    <section className="glass scraped-analysis-card">
        <div className="section-head">
        <div>
          <p className="eyebrow">AI RESEARCH GATE</p>
          <h2>Make this source usable</h2>
          <p className="muted">A post must be analyzed before it can become a pillar.</p>
        </div>
        <div className="analysis-head-actions">{analyzed && <span className="status">Analyzed</span>}{analysis && !editing && <button className="button button-sm" onClick={() => { setDraft(analysis); setEditing(true); }}><Pencil size={14} /> Correct analysis</button>}</div>
      </div>
      {!analysis ? (
        <div className="analysis-empty">
          <p className="muted">AI will extract the strategic title, angle, audience, pain, why, hook, CTA, formats, and claims from the transcript.</p>
          <button className="button primary" onClick={runAnalysis} disabled={busy || !hasTranscript}>
            <Sparkles size={15} /> {busy ? 'Analyzing…' : 'Analyze with AI'}
          </button>
          {!hasTranscript && <small className="muted">A transcript is required for analysis.</small>}
          {busy && <AiCharging active label="Reading and analyzing source" className="analysis-pending-charge"><div /></AiCharging>}
        </div>
      ) : (
        <AiCharging active={busy && !editing} label="Updating analysis" className="ai-charge-block"><div className="scraped-analysis-fields">
          {editing && draft ? <>
            <p className="analysis-edit-note">Adjust anything the AI misunderstood. These corrections are saved with the source and used when you create its pillar.</p>
            <JsonTextEditor value={draft as Record<string, any>} onChange={(next) => setDraft(next as Analysis)} />
            <div className="analysis-edit-actions"><button className="button primary" onClick={saveAnalysis} disabled={busy}><Check size={14} /> {busy ? 'Saving…' : 'Save corrections'}</button><button className="button" onClick={() => { setDraft(analysis); setEditing(false); }} disabled={busy}><X size={14} /> Cancel</button></div>
          </> : <>
          <div className="analysis-title-field"><span>Suggested pillar title</span><strong>{analysis.title || 'Not extracted'}</strong></div>
          <div className="analysis-title-field big-idea-field"><span>Big idea · reusable concept</span><strong>{analysis.bigIdea || 'Not extracted'}</strong><small>The broader concept behind this specific Reel. This is what can become a pillar and generate multiple original pieces.</small></div>
          <div className="analysis-field"><span>Specific example in this post</span><p>{analysis.specificExample || 'Not extracted'}</p></div>
          <div className="analysis-field"><span>Summary</span><p>{analysis.summary || 'Not extracted'}</p></div>
          <div className="analysis-field"><span>Angle</span><p>{analysis.angle || 'Not extracted'}</p></div>
          <div className="analysis-field"><span>Who</span><p>{analysis.who || analysis.audience || 'Not extracted'}</p></div>
          <div className="analysis-field"><span>Pain / problem</span><p>{analysis.pain || 'Not extracted'}</p></div>
          <div className="analysis-field"><span>Why it works</span><p>{analysis.why || 'Not extracted'}</p></div>
          <div className="analysis-field"><span>Extracted hook</span><p>{analysis.hook || 'Not extracted'}</p></div>
          <div className="analysis-field"><span>Hook pattern</span><p>{analysis.hookPattern || 'Not extracted'}</p></div>
          <div className="analysis-field"><span>CTA</span><p>{analysis.cta || 'Not extracted'}</p></div>
          <div className="analysis-field"><span>Useful formats</span><p>{analysis.contentFormats?.length ? analysis.contentFormats.join(' · ') : 'Not extracted'}</p></div>
          <div className="analysis-field"><span>Key claims</span>{analysis.keyClaims?.length ? <ul>{analysis.keyClaims.map((claim) => <li key={claim}>{claim}</li>)}</ul> : <p>Not extracted</p>}</div>
          <div className="analysis-field"><span>AI recommendation</span><p>{analysis.recommendation || 'Not provided'}{typeof analysis.confidence === 'number' ? ` · ${Math.round(analysis.confidence * 100)}% confidence` : ''}</p></div>
          <div className="analysis-edit-actions"><button className="button" onClick={runAnalysis} disabled={busy || !hasTranscript}><Sparkles size={15} /> {busy ? 'Re-analyzing…' : 'Re-analyze'}</button></div>
          </>}
        </div></AiCharging>
      )}
    </section>
  );
}


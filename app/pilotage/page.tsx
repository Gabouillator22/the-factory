'use client';

import useSWR from 'swr';
import { BarChart3, CircleAlert, Factory, Layers3, RefreshCw, Send } from 'lucide-react';
import { FactoryShell } from '../../components/factory-shell';
import { Header } from '../../components/data-view';

type FunnelStep = {
  step: string;
  ideas: number;
  pieces: number;
  published: number;
};

type FunnelSnapshot = {
  asOf: string;
  totals: {
    ideas: number;
    pieces: number;
    published: number;
    publishedThisMonth: number;
  };
  steps: FunnelStep[];
};

async function fetchSnapshot(url: string): Promise<FunnelSnapshot> {
  const response = await fetch(url);
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || 'Unable to load funnel data.');
  return payload as FunnelSnapshot;
}

const numberFormat = new Intl.NumberFormat('en-US');

function Metric({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: typeof Layers3;
  label: string;
  value: number;
  detail: string;
}) {
  return (
    <article className="pilotage-metric">
      <div className="pilotage-metric-top"><Icon size={16} aria-hidden="true" /><span>{label}</span></div>
      <strong>{numberFormat.format(value)}</strong>
      <small>{detail}</small>
    </article>
  );
}

export default function PilotagePage() {
  const { data, error, isLoading, mutate } = useSWR<FunnelSnapshot>('/api/pilotage', fetchSnapshot, {
    revalidateOnFocus: false,
  });

  return (
    <FactoryShell>
      <div className="pilotage-page">
        <Header eyebrow="FUNNEL · F1" title="Funnel" />
        <p className="pilotage-intro">Track ideas, content pieces, and published work from the data already recorded in The Factory.</p>

        {isLoading && (
          <section className="pilotage-loading" aria-label="Loading funnel data" aria-busy="true">
            <div className="pilotage-metric-skeleton" />
            <div className="pilotage-metric-skeleton" />
            <div className="pilotage-metric-skeleton" />
            <div className="pilotage-panel-skeleton" />
          </section>
        )}

        {error && (
          <section className="pilotage-state pilotage-error" role="alert">
            <CircleAlert size={20} aria-hidden="true" />
            <div><h2>Funnel data is unavailable</h2><p>{error.message}</p></div>
            <button className="button" type="button" onClick={() => mutate()}><RefreshCw size={14} /> Retry</button>
          </section>
        )}

        {data && data.totals.ideas + data.totals.pieces === 0 && (
          <section className="pilotage-state pilotage-empty">
            <Layers3 size={22} aria-hidden="true" />
            <h2>Your funnel is empty</h2>
            <p>Add an idea or create a content piece to start tracking activity.</p>
          </section>
        )}

        {data && data.totals.ideas + data.totals.pieces > 0 && (
          <>
            <section className="pilotage-metrics" aria-label="Indicateurs du funnel">
              <Metric icon={Layers3} label="Ideas recorded" value={data.totals.ideas} detail="Active ideas across all funnel stages" />
              <Metric icon={Factory} label="Content pieces" value={data.totals.pieces} detail="All statuses, excluding deleted pieces" />
              <Metric icon={Send} label="Published this month" value={data.totals.publishedThisMonth} detail={`${numberFormat.format(data.totals.published)} published overall`} />
            </section>

            <section className="pilotage-breakdown" aria-labelledby="pilotage-breakdown-title">
              <div className="pilotage-section-head">
                <div><p className="eyebrow">BREAKDOWN</p><h2 id="pilotage-breakdown-title">Activity by funnel stage</h2></div>
                <span className="pilotage-asof">Updated {new Date(data.asOf).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</span>
              </div>
              <div className="pilotage-table-wrap">
                <table className="pilotage-table">
                  <thead><tr><th scope="col">Stage</th><th scope="col">Ideas</th><th scope="col">Content pieces</th><th scope="col">Published</th><th scope="col">Relative volume</th></tr></thead>
                  <tbody>{data.steps.map((step) => {
                    const width = step.ideas > 0 ? Math.min(100, Math.round((step.pieces / step.ideas) * 100)) : step.pieces > 0 ? 100 : 0;
                    return <tr key={step.step}>
                      <th scope="row"><span className={`pilotage-step-mark ${step.step.toLowerCase()}`} />{step.step}</th>
                      <td>{numberFormat.format(step.ideas)}</td>
                      <td>{numberFormat.format(step.pieces)}</td>
                      <td>{numberFormat.format(step.published)}</td>
                      <td><div className="pilotage-bar-track" aria-label={`${width}% de contenus par rapport aux idées`}><span style={{ width: `${width}%` }} /></div></td>
                    </tr>;
                  })}</tbody>
                  <tfoot><tr><th scope="row">Total</th><td>{numberFormat.format(data.totals.ideas)}</td><td>{numberFormat.format(data.totals.pieces)}</td><td>{numberFormat.format(data.totals.published)}</td><td><span className="pilotage-total-note"><BarChart3 size={14} /> Recorded volume</span></td></tr></tfoot>
                </table>
              </div>
              <p className="pilotage-footnote">Bars compare content pieces with ideas at each stage. They show relative volume, not a conversion rate.</p>
            </section>
          </>
        )}
      </div>

      <style jsx>{`
        .pilotage-page { padding: 4px 0 56px; }
        .pilotage-intro { max-width: 66ch; margin: -9px 0 25px; color: var(--text-secondary); font-size: 13px; line-height: 1.65; }
        .pilotage-metrics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-bottom: 18px; }
        .pilotage-metric { min-width: 0; display: grid; gap: 12px; padding: 18px 20px; border: 1px solid var(--border-glass); border-radius: 12px; background: linear-gradient(145deg, rgba(255,255,255,.045), rgba(255,255,255,.018)); }
        .pilotage-metric-top { display: flex; align-items: center; gap: 9px; color: var(--text-secondary); font-size: 12px; }
        .pilotage-metric-top :global(svg) { color: #83aef5; }
        .pilotage-metric strong { font-size: clamp(25px, 3vw, 34px); line-height: 1; font-variant-numeric: tabular-nums; letter-spacing: -.03em; }
        .pilotage-metric small { color: var(--text-muted); font-size: 11px; line-height: 1.45; }
        .pilotage-breakdown { overflow: hidden; border: 1px solid var(--border-glass); border-radius: 13px; background: rgba(255,255,255,.025); }
        .pilotage-section-head { display: flex; justify-content: space-between; align-items: end; gap: 20px; padding: 20px 22px 17px; border-bottom: 1px solid var(--border-glass); }
        .pilotage-section-head .eyebrow { margin: 0 0 7px; }
        .pilotage-section-head h2 { margin: 0; font-size: 17px; letter-spacing: -.02em; }
        .pilotage-asof { color: var(--text-muted); font-size: 11px; white-space: nowrap; }
        .pilotage-table-wrap { width: 100%; overflow-x: auto; }
        .pilotage-table { width: 100%; min-width: 650px; border-collapse: collapse; text-align: left; }
        .pilotage-table th, .pilotage-table td { padding: 13px 18px; border-bottom: 1px solid rgba(255,255,255,.055); }
        .pilotage-table thead th { color: var(--text-muted); font-size: 10px; font-weight: 500; letter-spacing: .04em; }
        .pilotage-table tbody th, .pilotage-table tfoot th { color: var(--text-primary); font-size: 12px; font-weight: 600; }
        .pilotage-table td { color: var(--text-secondary); font-size: 12px; font-variant-numeric: tabular-nums; }
        .pilotage-step-mark { display: inline-block; width: 7px; height: 7px; margin-right: 9px; border-radius: 50%; background: #718096; vertical-align: 1px; }
        .pilotage-step-mark.tofu { background: #73a6f4; }
        .pilotage-step-mark.mofu { background: #9a8bea; }
        .pilotage-step-mark.bofu { background: #65c4a3; }
        .pilotage-bar-track { width: 100%; height: 5px; overflow: hidden; border-radius: 5px; background: rgba(255,255,255,.09); }
        .pilotage-bar-track span { display: block; height: 100%; border-radius: inherit; background: #6d9fea; }
        .pilotage-table tfoot th, .pilotage-table tfoot td { border: 0; border-top: 1px solid var(--border-glass); }
        .pilotage-total-note { display: inline-flex; align-items: center; gap: 6px; color: var(--text-muted); font-size: 10px; }
        .pilotage-footnote { margin: 0; padding: 0 22px 17px; color: var(--text-muted); font-size: 10px; line-height: 1.5; }
        .pilotage-state { display: flex; align-items: flex-start; gap: 12px; padding: 20px; border: 1px solid var(--border-glass); border-radius: 12px; background: var(--bg-surface); color: var(--text-secondary); }
        .pilotage-state h2 { margin: 0 0 5px; color: var(--text-primary); font-size: 14px; }
        .pilotage-state p { margin: 0; font-size: 12px; line-height: 1.55; }
        .pilotage-state :global(> svg) { flex: none; margin-top: 1px; }
        .pilotage-error { border-color: rgba(248,113,113,.25); }
        .pilotage-error :global(> svg) { color: #f28d8d; }
        .pilotage-error .button { margin-left: auto; flex: none; }
        .pilotage-empty { display: grid; justify-items: center; text-align: center; padding: 48px 20px; }
        .pilotage-empty :global(> svg) { color: #83aef5; margin-bottom: 4px; }
        .pilotage-empty p { max-width: 42ch; }
        .pilotage-loading { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
        .pilotage-metric-skeleton, .pilotage-panel-skeleton { border: 1px solid var(--border-glass); border-radius: 12px; background: rgba(255,255,255,.035); animation: pilotage-pulse 1.4s ease-in-out infinite alternate; }
        .pilotage-metric-skeleton { height: 112px; }
        .pilotage-panel-skeleton { grid-column: 1 / -1; height: 270px; }
        @keyframes pilotage-pulse { from { opacity: .45; } to { opacity: .85; } }
        @media (max-width: 760px) {
          .pilotage-metrics, .pilotage-loading { grid-template-columns: 1fr; }
          .pilotage-metric { grid-template-columns: 1fr auto; align-items: center; gap: 7px 12px; padding: 15px 16px; }
          .pilotage-metric-top { grid-column: 1 / -1; }
          .pilotage-metric strong { grid-row: 2; }
          .pilotage-metric small { grid-column: 2; grid-row: 2; text-align: right; }
          .pilotage-section-head { align-items: flex-start; flex-direction: column; gap: 10px; padding: 17px 16px 14px; }
          .pilotage-footnote { padding: 0 16px 15px; }
          .pilotage-error { flex-wrap: wrap; }
          .pilotage-error .button { margin: 2px 0 0 32px; }
        }
        @media (prefers-reduced-motion: reduce) { .pilotage-metric-skeleton, .pilotage-panel-skeleton { animation: none; } }
      `}</style>
    </FactoryShell>
  );
}

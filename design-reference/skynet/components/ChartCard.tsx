"use client";
import { ResponsiveContainer } from "recharts";
import { GlassCard } from "@/components/ui";
import { OUTCOMES } from "@/lib/outcomes";

export function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ name?: string; value?: string | number; color?: string }>; label?: string | number }) {
  if (!active || !payload?.length) return null;
  return <div className="chart-tooltip"><div className="chart-tooltip-label">{label || "Détail"}</div>{payload.map((entry, index) => <div key={`${entry.name}-${index}`} className="chart-tooltip-row"><span><i style={{ background: entry.color || "var(--accent)" }} />{entry.name || "Valeur"}</span><strong>{entry.value ?? "—"}</strong></div>)}</div>;
}

export const CHART_GRID_PROPS = { stroke: "var(--chart-grid)", vertical: false };
export const CHART_AXIS_PROPS = {
  stroke: "var(--chart-axis)",
  tick: { fill: "var(--chart-text)", fontSize: 11, fontFamily: "var(--sans)" },
  tickLine: false,
  axisLine: { stroke: "var(--chart-axis)" },
};
export const CHART_TOOLTIP_STYLE = {
  background: "var(--chart-tooltip-bg)",
  border: "1px solid var(--chart-tooltip-border)",
  borderRadius: 6,
  color: "var(--chart-tooltip-text)",
  fontSize: 12,
  boxShadow: "0 12px 30px rgba(16,24,40,.18)",
};
export const CHART_COLORS = {
  succes: OUTCOMES.appointment.color,
  aSuivre: OUTCOMES.follow_up.color,
  refus: OUTCOMES.refusal.color,
  messagerie: OUTCOMES.voicemail.color,
  mauvaisContact: OUTCOMES.none.color,
  rdv: OUTCOMES.appointment.color,
  neutral: ["#475467", "#175CD3", "#027A48", "#6941C6", "#8A5A44"],
  accentDot: "var(--accent)",
};
export const RESULT_COLOR: Record<string, string> = {
  "Succès": CHART_COLORS.succes,
  "À suivre": CHART_COLORS.aSuivre,
  "Refus": CHART_COLORS.refus,
  "Messagerie / Non connecté": CHART_COLORS.messagerie,
  "Mauvais contact": CHART_COLORS.mauvaisContact,
};

// Exact Flunter outcome-detail labels. Unknown/null values deliberately use
// the neutral fallback so charts never invent a business category.
export const DETAIL_RESULT_COLOR: Record<string, string> = {
  "Non renseigné": OUTCOMES.none.color,
  "Rendez-vous pris": OUTCOMES.appointment.color,
  "Intéressé": OUTCOMES.conversation.color,
  "Envoyer un email": OUTCOMES.follow_up.color,
  "À recontacter plus tard": OUTCOMES.follow_up.color,
  "Pas intéressé": OUTCOMES.refusal.color,
  "Déjà équipé": OUTCOMES.refusal.color,
  "Raccroche au nez": OUTCOMES.refusal.color,
  "Pas de réponse": OUTCOMES.none.color,
  "Message vocal laissé": OUTCOMES.voicemail.color,
  "Messagerie vocale": OUTCOMES.voicemail.color,
  "Mauvais numéro": OUTCOMES.none.color,
  "Plus dans l'entreprise": OUTCOMES.none.color,
  "Intermédiaire": OUTCOMES.conversation.color,
  "Pas la bonne personne": OUTCOMES.none.color,
  "Referral": OUTCOMES.conversation.color,
  "Mauvais ciblage": OUTCOMES.none.color,
  "Non catégorisé": OUTCOMES.none.color,
};

export function ChartCard({
  title, subtitle, action, height = 280, children, empty,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  height?: number;
  children: React.ReactElement;
  empty?: boolean;
}) {
  return (
    <GlassCard title={title} subtitle={subtitle} action={action} className="chart-frame">
      <div style={{ height }} className="relative z-[1] p-5">
        {empty ? (
          <div className="data-unavailable flex h-full flex-col items-center justify-center gap-2 text-xs text-white/35">
            <span>Donnée pas encore disponible</span>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            {children}
          </ResponsiveContainer>
        )}
      </div>
    </GlassCard>
  );
}

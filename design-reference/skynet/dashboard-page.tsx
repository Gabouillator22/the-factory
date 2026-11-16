"use client";

import Link from "next/link";
import { useMemo } from "react";
import { AlertCircle, CalendarClock, CheckCircle2, Clock3, Mail, Phone, PhoneCall, RefreshCw } from "lucide-react";
import { useLiveData } from "@/hooks/useLiveData";
import { GlassCard, KPIBar, SectionHeader } from "@/components/ui";

type Metric = { id: string; label: string; value: number; href: string };
type DayData = {
  date: string; source: string; refreshedAt: string; error?: string;
  metrics: Metric[];
  urgencies: Array<{ id: string; type: "rappel" | "email" | "rdv"; title: string; detail?: string | null; dueAt?: string | null; priority?: string | null; lead?: { id?: string; nom_complet?: string; societe?: string; phone?: string; email?: string }; href: string }>;
  queue: Array<{ id: string; name: string; company?: string | null; phone?: string | null; email?: string | null; status?: string | null; temperature?: string | null; reason: string; href: string }>;
  counts: { appels: number; actions: number; rappels: number; emails: number; rdvAConfirmer: number; leadsAppelables: number; overdue: number };
};

const frDate = (value: string, options: Intl.DateTimeFormatOptions = {}) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", ...options }).format(new Date(value));
const time = (value?: string | null) => value ? frDate(value, { hour: "2-digit", minute: "2-digit" }) : "Échéance non renseignée";
const urgencyLabel = (type: DayData["urgencies"][number]["type"]) => type === "rappel" ? "Rappel" : type === "email" ? "E-mail" : "Confirmation RDV";
const urgencyIcon = (type: DayData["urgencies"][number]["type"]) => type === "rappel" ? PhoneCall : type === "email" ? Mail : CalendarClock;

export default function Dashboard() {
  const live = useLiveData<DayData>("/api/dashboard/day", { refreshInterval: 60000 });
  const data = live.data;
  const today = useMemo(() => new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeZone: "Europe/Paris" }).format(new Date()), []);

  return <>
    <SectionHeader eyebrow="Votre activité commerciale" title="Ma journée" description={data ? frDate(`${data.date}T12:00:00`, { dateStyle: "full" }) : today} action={<div className="flex items-center gap-3"><span className="hidden text-xs text-white/45 sm:inline">{data?.source || "Données commerciales"}{data?.refreshedAt ? ` · Actualisé à ${time(data.refreshedAt)}` : ""}</span><button type="button" aria-label="Actualiser la journée" onClick={() => void live.refresh()} className="glass-control grid h-10 w-10 place-items-center rounded-xl"><RefreshCw size={15} className={live.isRefreshing ? "animate-spin" : ""} /></button></div>} />

    {live.isLoading && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Chargement des indicateurs">{Array.from({ length: 4 }, (_, i) => <div key={i} className="glass h-28 animate-pulse rounded-2xl" />)}</div>}
    {live.error && <div role="alert" className="mb-5 flex items-start gap-3 rounded-xl border border-red-400/30 bg-red-500/[.08] p-4 text-sm text-red-200"><AlertCircle size={17} className="mt-0.5 shrink-0" /><span>Les données de la journée n’ont pas pu être chargées. {data?.error || "Vérifiez la connexion à Supabase V2 puis actualisez."}</span></div>}
    {!live.isLoading && !data && !live.error && <div role="status" className="mb-5 rounded-xl border border-white/10 p-4 text-sm text-white/60">Aucune donnée de journée n’est disponible.</div>}

    {data && <>
      <section aria-label="Indicateurs du jour"><KPIBar items={data.metrics.map((metric) => ({ label: metric.label, value: metric.value.toLocaleString("fr-FR"), href: metric.href }))} /></section>

      <section className="mt-6 grid gap-5 xl:grid-cols-[1.05fr_.95fr]">
        <GlassCard title="À traiter en priorité" subtitle={`${data.urgencies.length} éléments · ordre basé sur échéance et priorité enregistrées`}>
          <div className="divide-y divide-white/[.07]">
            {data.urgencies.map((item) => { const Icon = urgencyIcon(item.type); const contact = item.lead?.nom_complet || item.lead?.societe; return <div key={`${item.type}-${item.id}`} className="flex items-start gap-3 px-5 py-4"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/[.055] text-accent"><Icon size={16} /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="text-sm font-medium">{item.title}</span><span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-white/45">{urgencyLabel(item.type)}</span>{item.priority && <span className="text-[10px] text-white/45">{item.priority}</span>}</div><div className="mt-1 text-xs text-white/50">{contact ? `${contact} · ` : ""}{item.detail || "Suivi commercial"}</div><div className="mt-1 flex items-center gap-1.5 text-[11px] text-white/40"><Clock3 size={12} />{time(item.dueAt)}</div></div><Link href={item.href} className="shrink-0 rounded-lg border border-white/10 px-3 py-2 text-xs hover:border-accent/50 hover:text-accent">Ouvrir</Link></div>; })}
            {!data.urgencies.length && <div className="flex items-center gap-3 p-6 text-sm text-white/55"><CheckCircle2 size={18} className="text-emerald-300" />Aucun rappel, e-mail brouillon ou rendez-vous à confirmer dans les données chargées.</div>}
          </div>
          <div className="border-t border-white/[.07] px-5 py-3 text-[11px] text-white/40">Sources : {data.counts.actions} actions · {data.counts.emails} brouillons · {data.counts.rdvAConfirmer} RDV à confirmer</div>
        </GlassCard>

        <GlassCard title="Leads à appeler" subtitle={`${data.queue.length} contacts dans la file · déjà appelés aujourd’hui retirés`}>
          <div className="divide-y divide-white/[.07]">
            {data.queue.map((lead) => <div key={lead.id} className="flex items-center gap-3 px-5 py-3.5"><div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent/10 text-xs font-semibold text-accent">{lead.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</div><div className="min-w-0 flex-1"><Link href={lead.href} className="block truncate text-sm font-medium hover:text-accent">{lead.name}</Link><div className="mt-1 truncate text-xs text-white/45">{lead.company || lead.reason}{lead.company ? ` · ${lead.reason}` : ""}{lead.temperature ? ` · ${lead.temperature}` : ""}</div></div>{lead.phone ? <a href={`tel:${lead.phone}`} aria-label={`Appeler ${lead.name}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/10 text-white/70 hover:border-accent/50 hover:text-accent"><Phone size={15} /></a> : <Link href={lead.href} className="shrink-0 rounded-lg border border-white/10 px-3 py-2 text-xs hover:border-accent/50 hover:text-accent">Fiche</Link>}</div>)}
            {!data.queue.length && <div className="p-6 text-sm text-white/50">Aucun lead appelable restant dans la sélection. La file utilise les statuts « À appeler » et « À rappeler ».</div>}
          </div>
          <div className="flex items-center justify-between border-t border-white/[.07] px-5 py-3"><span className="text-[11px] text-white/40">{data.counts.leadsAppelables} affichés · source leads Supabase V2</span><Link href="/crm/leads" className="text-xs text-accent hover:underline">Rechercher un contact</Link></div>
        </GlassCard>
      </section>
    </>}
  </>;
}

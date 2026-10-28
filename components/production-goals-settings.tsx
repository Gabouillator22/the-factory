"use client";
import { useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Archive, MoreHorizontal, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { GlassCard } from "./ui";
import { Select } from "./ui/select";
import { ConfirmDialog, PromptDialog } from "./ui/dialogs";
import { FORMAT_KINDS } from "../lib/format-kinds";

const fetcher = (url: string) => fetch(url).then((r) => r.json());
const PLATFORMS = ["instagram", "youtube", "x", "linkedin", "tiktok", "email"];
const kindLabel = (kind: string) => ({ reel: "Short video", carousel: "Carousel", post: "Single post", thread: "Thread", longform: "Long-form", newsletter: "Newsletter" } as Record<string, string>)[kind] || kind;

function buildMap(rows: any[]) {
  const map: Record<string, Record<string, number>> = {};
  for (const row of rows) { (map[row.platform] ||= {})[row.format] = row.weeklyTarget; }
  return map;
}

async function call(url: string, method: string, body?: unknown) {
  const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data: j };
}

export default function ProductionGoalsSettings() {
  const [weekId, setWeekId] = useState("");
  const { data: weeksData } = useSWR("/api/production/weeks?before=2&after=10", fetcher);
  const { data, mutate } = useSWR(`/api/settings/production-goals${weekId ? `?weekId=${weekId}` : ""}`, fetcher);
  const { data: fmtData, mutate: mutateFormats } = useSWR("/api/settings/formats?archived=1", fetcher);
  const weeks: any[] = weeksData?.weeks || [];
  const all: any[] = fmtData?.formats || [];
  const templateMap = useMemo(() => buildMap(data?.template || []), [data]);
  const overrideMap = useMemo(() => buildMap(data?.overrides || []), [data]);
  const managing = !weekId; // formats are edited on the template view, not on a single week's overrides

  const [rename, setRename] = useState<any>(null);
  const [del, setDel] = useState<any>(null);
  const [drafts, setDrafts] = useState<Record<string, { label: string; kind: string }>>({});

  async function save(platform: string, format: string, value: string): Promise<boolean> {
    const weeklyTarget = Number(value);
    if (value.trim() === "" || !Number.isFinite(weeklyTarget) || weeklyTarget < 0) return false;
    const r = await call("/api/settings/production-goals", "PUT", { platform, format, weeklyTarget, weekId: weekId || undefined });
    if (!r.ok) { toast.error(r.data.error || "Could not save this target"); return false; }
    mutate();
    return true;
  }
  async function addFormat(platform: string) {
    const d = drafts[platform] || { label: "", kind: "reel" };
    if (!d.label.trim()) return;
    const r = await call("/api/settings/formats", "POST", { platform, label: d.label, kind: d.kind });
    if (!r.ok) return toast.error(r.data.error || "Could not add the format");
    setDrafts((cur) => ({ ...cur, [platform]: { label: "", kind: d.kind } }));
    await Promise.all([mutateFormats(), mutate()]);
    toast.success(`${d.label.trim()} added to ${platform}`);
  }
  async function patch(id: string, body: Record<string, unknown>, message: string) {
    const r = await call(`/api/settings/formats/${id}`, "PATCH", body);
    if (!r.ok) return toast.error(r.data.error || "Could not update");
    await Promise.all([mutateFormats(), mutate()]);
    toast.success(message);
  }
  async function remove(format: any) {
    const r = await call(`/api/settings/formats/${format.id}`, "DELETE");
    if (r.ok) { await Promise.all([mutateFormats(), mutate()]); return toast.success(`${format.label} deleted`); }
    if (r.status === 409) { setDel({ ...format, pieceCount: r.data.pieceCount, blocked: true }); return; }
    toast.error(r.data.error || "Could not delete");
  }

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">PRODUCTION</p>
          <h1>Production goals &amp; content types</h1>
          <p className="muted">
            Define the content types each platform has, and how many you want per week. Add or remove a type here and every list, filter,
            chart and KPI updates. Pick a week below to override its targets (vacation, a push week).
          </p>
        </div>
      </div>

      <GlassCard>
        <div className="section-head">
          <div>
            <p className="eyebrow">EDITING</p>
            <h2>{weekId ? (weeks.find((w) => w.id === weekId)?.weekLabel || "Selected week") : "Default template (every week)"}</h2>
          </div>
          <Select className="goals-week-select" aria-label="Week to edit" value={weekId} onChange={(event) => setWeekId(event.target.value)}>
            <option value="">Default template</option>
            {weeks.map((w) => <option value={w.id} key={w.id}>{w.weekLabel} — override</option>)}
          </Select>
        </div>
        {weekId && <p className="muted" style={{ marginBottom: 4 }}>Greyed numbers are the template. Type a number to override it for this week only. Content types are managed on the default template.</p>}
      </GlassCard>

      {PLATFORMS.map((platform) => {
        const rows = all.filter((f) => f.platform === platform && !f.archived);
        const archived = all.filter((f) => f.platform === platform && f.archived);
        const total = rows.reduce((sum, f) => sum + (overrideMap[platform]?.[f.slug] ?? templateMap[platform]?.[f.slug] ?? 0), 0);
        const draft = drafts[platform] || { label: "", kind: "reel" };
        return (
          <GlassCard key={platform} className="goals-platform-card">
            <div className="goals-platform-head">
              <h3>{platform}</h3>
              <span className="muted">{total} per week in total</span>
            </div>
            <div className="goals-format-row head"><span>Content type</span><span className="goals-kind">Writes as</span><span className="goals-count">Pieces</span><span>Weekly target</span><span /></div>
            {rows.map((f) => (
              <div className="goals-format-row" key={`${f.id}-${weekId}`}>
                <span className="goals-format-name">{f.label}</span>
                <span className="goals-kind">{kindLabel(f.kind)}</span>
                <span className="goals-count">{f.pieceCount}</span>
                <GoalInput initial={String(overrideMap[platform]?.[f.slug] ?? templateMap[platform]?.[f.slug] ?? "")} placeholder={weekId ? String(templateMap[platform]?.[f.slug] ?? 0) : "0"} onSave={(value) => save(platform, f.slug, value)} />
                {managing ? (
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild><button type="button" className="goals-menu-trigger" aria-label={`Actions for ${f.label}`}><MoreHorizontal size={16} /></button></DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Content className="saas-menu-content" align="end" sideOffset={5} collisionPadding={10}>
                        <DropdownMenu.Item className="saas-menu-item" onSelect={() => setRename(f)}><Pencil size={14} /><span>Rename</span></DropdownMenu.Item>
                        <DropdownMenu.Item className="saas-menu-item" onSelect={() => patch(f.id, { archived: true }, `${f.label} archived`)}><Archive size={14} /><span>Archive (hide, keep pieces)</span></DropdownMenu.Item>
                        <DropdownMenu.Separator className="pipeline-actions-separator" />
                        <DropdownMenu.Item className="saas-menu-item pipeline-delete-item" onSelect={() => setDel(f)}><Trash2 size={14} /><span>Delete…</span></DropdownMenu.Item>
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>
                ) : <span />}
              </div>
            ))}
            {!rows.length && <p className="muted" style={{ padding: "10px 4px" }}>No content type yet for {platform}.</p>}
            {managing && (
              <form className="goals-add" onSubmit={(e) => { e.preventDefault(); addFormat(platform); }}>
                <input value={draft.label} placeholder={`New ${platform} content type (e.g. Podcast clip)`} maxLength={60} onChange={(e) => setDrafts((cur) => ({ ...cur, [platform]: { ...draft, label: e.target.value } }))} />
                <Select aria-label="How this content type is written" value={draft.kind} onChange={(e) => setDrafts((cur) => ({ ...cur, [platform]: { ...draft, kind: e.target.value } }))}>
                  {FORMAT_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
                </Select>
                <button type="submit" className="button" disabled={!draft.label.trim()}><Plus size={14} /> Add</button>
              </form>
            )}
            {managing && archived.length > 0 && (
              <div className="goals-archived">
                Archived
                {archived.map((f) => (
                  <div className="goals-archived-row" key={f.id}><span>{f.label} · {f.pieceCount} pieces</span><button type="button" className="button" onClick={() => patch(f.id, { archived: false }, `${f.label} restored`)}><RotateCcw size={13} /> Restore</button></div>
                ))}
              </div>
            )}
          </GlassCard>
        );
      })}

      <PromptDialog open={Boolean(rename)} title="Rename content type" label="Name" initial={rename?.label || ""} confirmLabel="Rename" onClose={() => setRename(null)} onConfirm={(label) => patch(rename.id, { label }, "Renamed")} />
      <ConfirmDialog
        open={Boolean(del)}
        title={del?.blocked ? `${del.label} is still used` : `Delete ${del?.label}?`}
        confirmLabel={del?.blocked ? "" : "Delete"}
        danger
        secondary={del ? { label: "Archive instead", onClick: () => patch(del.id, { archived: true }, `${del.label} archived`) } : undefined}
        onClose={() => setDel(null)}
        onConfirm={() => remove(del)}
      >
        {del?.blocked || del?.pieceCount > 0
          ? <p>{del?.pieceCount} piece{del?.pieceCount === 1 ? "" : "s"} still use{del?.pieceCount === 1 ? "s" : ""} this content type, so it can't be deleted. Archiving hides it from every list and goal, and keeps your pieces untouched.</p>
          : <p>This removes the content type and its weekly targets. No pieces use it.</p>}
      </ConfirmDialog>
    </>
  );
}

// Autosaves 700 ms after you stop typing, on Enter and on blur, and shows the result next to the field.
function GoalInput({ initial, placeholder, onSave }: { initial: string; placeholder: string; onSave: (value: string) => Promise<boolean> }) {
  const [value, setValue] = useState(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const last = useRef(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  async function commit(next: string) {
    if (timer.current) clearTimeout(timer.current);
    if (next === last.current || next.trim() === "") return;
    setState("saving");
    const ok = await onSave(next);
    if (ok) last.current = next;
    setState(ok ? "saved" : "error");
    if (ok) setTimeout(() => setState("idle"), 1800);
  }
  return (
    <span className="goal-input-wrap">
      <input
        type="number"
        min={0}
        value={value}
        placeholder={placeholder}
        onChange={(event) => {
          setValue(event.target.value);
          setState("idle");
          if (timer.current) clearTimeout(timer.current);
          const next = event.target.value;
          timer.current = setTimeout(() => commit(next), 700);
        }}
        onKeyDown={(event) => { if (event.key === "Enter") commit(value); }}
        onBlur={() => commit(value)}
      />
      <small className={`goal-input-state ${state}`}>{state === "saving" ? "Saving…" : state === "saved" ? "Saved ✓" : state === "error" ? "Not saved" : ""}</small>
    </span>
  );
}

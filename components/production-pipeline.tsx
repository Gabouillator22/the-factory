"use client";

import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import useSWR, { mutate as globalMutate } from "swr";
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { ArrowUpRight, CheckCircle2, Undo2, Copy, ExternalLink, Kanban, List, MoreHorizontal, Plus, Search, Trash2, X } from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { toast } from "sonner";
import { Breadcrumbs } from "./breadcrumbs";
import { EmptyState, Skeleton } from "./ui";
import ViewportBackdrop from "./viewport-backdrop";
import MenuSelect, { type MenuOption } from "./menu-select";
import ProductionKpiBar from "./production-kpi-bar";
import { useFormats } from "../lib/use-formats";
import { CONTENT_CREATION_STATUS_META, CONTENT_CREATION_STATUS_VALUES } from "../lib/piece-status-options";

const fetcher = async (url: string) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Could not load the production pipeline");
  return response.json();
};

const platforms = ["instagram", "youtube", "x", "linkedin", "tiktok", "email"];
const statuses = ["idea", "idea_validated", "writing", "scripted", "script_approved", "ready_to_shoot", "shot", "ready_to_edit", "editing", "ready_to_post", "posted"];
const labels: Record<string, string> = {
  idea: "Idea", idea_validated: "Idea validated", writing: "Writing", scripted: "Scripted", script_approved: "Script approved",
  ready_to_shoot: "Ready to shoot", shot: "Shot", ready_to_edit: "Ready to edit",
  editing: "Editing", ready_to_post: "Ready to post", posted: "Posted",
};
const statusColors: Record<string, string> = {
  idea: "var(--ui-color-d9b33c)", idea_validated: "var(--ui-color-b7c23c)", writing: "var(--ui-color-d9a23c)", scripted: "var(--ui-color-d9a23c)", script_approved: "var(--ui-color-d9a23c)",
  ready_to_shoot: "var(--ui-color-55a980)", shot: "var(--ui-color-3f9e9a)", ready_to_edit: "var(--ui-color-a77ac4)",
  editing: "var(--ui-color-d2769d)", ready_to_post: "var(--ui-color-8ca74c)", posted: "var(--ui-color-55a36b)",
};
const platformColors: Record<string, string> = {
  instagram: "var(--ui-color-d6487a)", youtube: "var(--ui-color-e5484d)", x: "var(--ui-color-a7aaa7)", linkedin: "var(--ui-color-3b82c4)", tiktok: "var(--ui-color-2dd9cc)", email: "var(--ui-color-8ca78e)",
};

// A script can fail the reviewer agent's checks (resolution not delivered, AI-tell phrasing, framework
// beat shape) and still get saved after the one capped retry — the pipeline ships the best attempt
// rather than blocking forever. Nothing in the UI used to show that, so a rejected script looked
// identical to a clean one. This surfaces it: any review_* flag means the reviewer's last word on this
// script was "no," and a human should read it before it moves further.
function needsRework(piece: any): string[] {
  const flags: string[] = piece.scripts?.[0]?.flags || [];
  return flags.filter((f) => f.startsWith('review_'));
}

function dateOnly(value: string | Date) {
  return new Date(value).toISOString().slice(0, 10);
}

function currentUtcWeekRange() {
  const today = new Date();
  const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const day = start.getUTCDay();
  start.setUTCDate(start.getUTCDate() + (day === 0 ? -6 : 1 - day));
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 6);
  return { from: dateOnly(start), to: dateOnly(end) };
}

function allowedStatuses(current: string): MenuOption[] {
  return statuses.map((value) => ({ value, label: labels[value], color: statusColors[value] }));
}

export default function ProductionPipeline() {
  const params = useSearchParams();
  const router = useRouter();
  const fm = useFormats();
  // Live from Settings > Production goals (content_formats): adding or removing a type updates every list below.
  const formatsByPlatform: Record<string, string[]> = Object.fromEntries(Object.entries(fm.map).map(([p, list]) => [p, list.map((f) => f.slug)]));
  const formatLabels: Record<string, string> = {}; for (const f of fm.formats) formatLabels[f.slug] ||= f.label;
  const platform = params.get("platform") || "";
  const status = params.get("status") || "";
  const selectedFormat = params.get("format") || "";
  const week = params.get("week") || "";
  const range = params.get("range") || week || "__all__";
  const datePresence = params.get("datePresence") || "__any__";
  const customFrom = params.get("from") || "";
  const customTo = params.get("to") || "";
  const [query, setQuery] = useState(params.get("q") || "");
  const [customDateFrom, setCustomDateFrom] = useState(customFrom);
  const [customDateTo, setCustomDateTo] = useState(customTo);
  const [selected, setSelected] = useState<any>(null);
  const [selectedDetails, setSelectedDetails] = useState<any>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [actionPiece, setActionPiece] = useState<any>(null);
  const [actionMode, setActionMode] = useState<"duplicate" | "delete" | null>(null);
  const [duplicateTitle, setDuplicateTitle] = useState("");
  const [duplicatePlatform, setDuplicatePlatform] = useState("instagram");
  const [duplicateFormat, setDuplicateFormat] = useState("short");
  const [actionBusy, setActionBusy] = useState(false);
  const [checked, setChecked] = useState<string[]>([]);
  const [bulkDate, setBulkDate] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkDeleteIds, setBulkDeleteIds] = useState<string[]>([]);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [draggingPiece, setDraggingPiece] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<string | null>(null);
  const draggedPieceId = useRef<string | null>(null);
  const droppedPiece = useRef(false);
  const [savingPublishDateIds, setSavingPublishDateIds] = useState<string[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newIdea, setNewIdea] = useState("");
  const [newPlatform, setNewPlatform] = useState(platform || "instagram");
  const [newFormat, setNewFormat] = useState(selectedFormat && (formatsByPlatform[platform] || []).includes(selectedFormat) ? selectedFormat : "short");
  const [newStatus, setNewStatus] = useState("idea");
  const [newPillarId, setNewPillarId] = useState("");
  const [pillarOptions, setPillarOptions] = useState<any[]>([]);
  const view = params.get("view") === "kanban" ? "kanban" : "list";
  const { data: weeksData } = useSWR("/api/production/weeks?before=2&after=6", fetcher);
  const weeks: any[] = weeksData?.weeks || [];
  const currentRange = currentUtcWeekRange();
  const selectedWeek = weeks.find((item: any) => item.id === range);
  const publishDateBounds = range === "__current__"
    ? currentRange
    : range === "__custom__"
      ? { from: customFrom, to: customTo }
      : selectedWeek
        ? { from: dateOnly(selectedWeek.startDate), to: dateOnly(selectedWeek.endDate) }
        : null;
  const queryParams = new URLSearchParams();
  if (platform) queryParams.set("platform", platform);
  // A board's columns are the status filter. Applying a single status to the data
  // set makes every other column look broken/empty, so status only narrows List view.
  if (status && view === "list") queryParams.set("status", status);
  if (selectedFormat) queryParams.set("format", selectedFormat);
  if (query) queryParams.set("q", query);
  if (datePresence === "__has__") queryParams.set("datePresence", "has");
  if (datePresence === "__none__") queryParams.set("datePresence", "none");
  if (datePresence !== "__none__" && publishDateBounds?.from) queryParams.set("from", publishDateBounds.from);
  if (datePresence !== "__none__" && publishDateBounds?.to) queryParams.set("to", publishDateBounds.to);
  const { data, isLoading, mutate } = useSWR(`/api/production?${queryParams.toString()}`, fetcher, { refreshInterval: 30000 });
  const pieces = data?.pieces || [];
  const formatOptions = useMemo(() => {
    const preset = platform ? formatsByPlatform[platform] || [] : Object.values(formatsByPlatform).flat();
    const discovered = pieces.filter((piece: any) => !platform || (piece.platform || []).includes(platform)).map((piece: any) => piece.format).filter(Boolean);
    return [...new Set([...preset, ...discovered])].map((value) => ({ value, label: formatLabels[value] || value.replaceAll("_", " ") }));
  }, [platform, pieces]);
  const counts = useMemo(() => Object.fromEntries(statuses.map((s) => [s, pieces.filter((p: any) => p.status === s).length])), [pieces]);

  const setFilters = useCallback((changes: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value); else next.delete(key);
    }
    router.replace(`/production/pipeline${next.size ? `?${next.toString()}` : ""}`, { scroll: false });
  }, [params, router]);
  const setFilter = useCallback((key: string, value: string) => setFilters({ [key]: value }), [setFilters]);

  useEffect(() => {
    setCustomDateFrom(customFrom);
    setCustomDateTo(customTo);
  }, [customFrom, customTo]);

  function changeDateRange(value: string) {
    if (value === "__all__") return setFilters({ range: value, week: "", from: "", to: "" });
    if (value === "__custom__") {
      setCustomDateFrom("");
      setCustomDateTo("");
      return setFilters({ range: value, week: "", from: "", to: "" });
    }
    if (value === "__current__") return setFilters({ range: value, week: "", from: "", to: "" });
    const selected = weeks.find((item: any) => item.id === value);
    if (!selected) return;
    setFilters({ range: value, week: value, from: dateOnly(selected.startDate), to: dateOnly(selected.endDate) });
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      const current = params.get("q") || "";
      if (query !== current) setFilter("q", query);
    }, 300);
    return () => clearTimeout(timer);
  }, [query, params, setFilter]);

  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    setDetailsLoading(true);
    fetch(`/api/pieces/${selected.id}`, { signal: controller.signal })
      .then(async (response) => {
        const json = await response.json();
        if (!response.ok) throw new Error(json.error || "Could not load content");
        setSelectedDetails(json);
      })
      .catch((error) => { if (error.name !== "AbortError") toast.error(error.message || "Could not load content preview"); })
      .finally(() => { if (!controller.signal.aborted) setDetailsLoading(false); });
    return () => controller.abort();
  }, [selected?.id]);

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setSelected(null); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected]);

  useEffect(() => {
    if (platform && selectedFormat && !formatOptions.some((option) => option.value === selectedFormat)) setFilter("format", "");
  }, [formatOptions, platform, selectedFormat, setFilter]);

  useEffect(() => {
    if (!createOpen) return;
    setNewPlatform(platform || "instagram");
    const currentFormats = formatsByPlatform[platform || "instagram"] || ["short"];
    setNewFormat(selectedFormat && currentFormats.includes(selectedFormat) ? selectedFormat : currentFormats[0]);
    fetch("/api/pillars?limit=100")
      .then(async (response) => { const result = await response.json(); if (response.ok) setPillarOptions(result.items || []); })
      .catch(() => toast.error("Could not load pillars. You can still create this as a standalone draft."));
  }, [createOpen, platform, selectedFormat]);

  if (isLoading || !data) return <Skeleton />;

  async function updateStatus(id: string, next: string) {
    const previous = data;
    mutate({ ...data, pieces: pieces.map((piece: any) => piece.id === id ? { ...piece, status: next } : piece) }, false);
    try {
      const response = await fetch(`/api/pieces/${id}/transition`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: next, createdBy: "human" }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        mutate(previous, false);
        toast.error(body.error || "Could not update status");
        return;
      }
      setSelected((current: any) => current?.id === id ? { ...current, status: next } : current);
      setSelectedDetails((current: any) => current?.id === id ? { ...current, status: next } : current);
      toast.success(`Moved to ${labels[next] || next}`);
      mutate();
    } catch {
      mutate(previous, false);
      toast.error("Status could not be saved. Check your connection and try again.");
    }
  }

  async function updateProductionDate(id: string, date: string) {
    const previous = data;
    const productionDate = date ? new Date(`${date}T00:00:00.000Z`).toISOString() : null;
    setSavingPublishDateIds((current) => current.includes(id) ? current : [...current, id]);
    mutate({ ...data, pieces: pieces.map((piece: any) => piece.id === id ? { ...piece, productionDate } : piece) }, false);
    try {
      const response = await fetch(`/api/pieces/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ productionDate }) });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        mutate(previous, false);
        toast.error(body.error || "Could not save production date");
        return;
      }
      toast.success(date ? "Production date saved, KPIs updated" : "Production date cleared");
      mutate();
      globalMutate((key) => typeof key === "string" && key.includes("/api/production/kpi"));
    } catch {
      mutate(previous, false);
      toast.error("Could not save production date");
    } finally {
      setSavingPublishDateIds((current) => current.filter((x) => x !== id));
    }
  }

  async function updatePublishDate(id: string, date: string) {
    const previous = data;
    const plannedPublishAt = date ? new Date(`${date}T00:00:00.000Z`).toISOString() : null;
    setSavingPublishDateIds((current) => current.includes(id) ? current : [...current, id]);
    mutate({ ...data, pieces: pieces.map((piece: any) => piece.id === id ? { ...piece, plannedPublishAt } : piece) }, false);
    try {
      const response = await fetch(`/api/pieces/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plannedPublishAt }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        mutate(previous, false);
        toast.error(body.error || "Could not save publication date");
        return;
      }
      toast.success(date ? "Publication date saved" : "Publication date cleared");
      mutate();
    } catch {
      mutate(previous, false);
      toast.error("Publication date could not be saved. Check your connection and try again.");
    } finally {
      setSavingPublishDateIds((current) => current.filter((pieceId) => pieceId !== id));
    }
  }

  function startAction(piece: any, mode: "duplicate" | "delete") {
    setActionPiece(piece);
    setActionMode(mode);
    if (mode === "duplicate") {
      const sourcePlatform = piece.platform?.[0] || "instagram";
      setDuplicateTitle(`${piece.title || "Untitled content"} (copy)`);
      setDuplicatePlatform(sourcePlatform);
      setDuplicateFormat(piece.format || (formatsByPlatform[sourcePlatform] || ["short"])[0]);
    }
  }

  async function submitPieceAction() {
    if (!actionPiece || !actionMode || actionBusy) return;
    setActionBusy(true);
    try {
      const response = actionMode === "duplicate"
        ? await fetch(`/api/pieces/${actionPiece.id}/duplicate`, {
            method: "POST", headers: { "content-type": "application/json" },
            body: JSON.stringify({ title: duplicateTitle, platform: duplicatePlatform, format: duplicateFormat }),
          })
        : await fetch(`/api/pieces/${actionPiece.id}/archive`, { method: "POST" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || `Could not ${actionMode} content`);
      toast.success(actionMode === "duplicate" ? "Content duplicated" : "Content deleted" );
      if (actionMode === "delete" && selected?.id === actionPiece.id) setSelected(null);
      setActionMode(null);
      setActionPiece(null);
      await mutate();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not complete that action");
    } finally {
      setActionBusy(false);
    }
  }

  async function createPiece() {
    if (createBusy || !newTitle.trim()) return;
    setCreateBusy(true);
    try {
      const response = await fetch("/api/pieces", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: newTitle.trim(), idea: newIdea.trim(), platform: [newPlatform], format: newFormat, status: newStatus, ...(newPillarId ? { pillarId: newPillarId } : { draftWithoutPillar: true }) }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not create content");
      toast.success("Content created");
      setCreateOpen(false);
      setNewTitle(""); setNewIdea(""); setNewPillarId("");
      setFilters({ platform: newPlatform, format: newFormat, status: "", q: "" });
      await mutate();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create content");
    } finally {
      setCreateBusy(false);
    }
  }

  async function bulkStatus(next: string) {
    const ids = checked.filter((id) => { const p = pieces.find((x: any) => x.id === id); return p && (next === "idea_validated" ? p.status === "idea" : p.status === "idea_validated"); });
    if (!ids.length) return toast.error(next === "idea_validated" ? "Select ideas that are still in Idea" : "Select validated ideas");
    const results = await Promise.all(ids.map((id) => fetch(`/api/pieces/${id}/transition`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: next, createdBy: "human" }) }).then((r) => r.ok)));
    const done = results.filter(Boolean).length;
    toast[done === ids.length ? "success" : "error"](`${done} of ${ids.length} ${next === "idea_validated" ? "validated" : "moved back to Idea"}`);
    setChecked([]);
    await mutate();
  }

  async function applyBulkPublishDate() {
    const ids = [...checked];
    if (!ids.length || bulkBusy) return;
    if (!bulkDate) return toast.error("Choose a publication date before applying it to the selected pieces");
    const plannedPublishAt = bulkDate ? new Date(`${bulkDate}T00:00:00.000Z`).toISOString() : null;
    setBulkBusy(true);
    const results = await Promise.all(ids.map(async (id) => {
      try {
        const response = await fetch(`/api/pieces/${id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ plannedPublishAt }),
        });
        return { id, ok: response.ok };
      } catch {
        return { id, ok: false };
      }
    }));
    const succeeded = results.filter((result) => result.ok).map((result) => result.id);
    const failed = results.length - succeeded.length;
    setChecked((current) => current.filter((id) => !succeeded.includes(id)));
    await mutate();
    toast[failed ? "error" : "success"](failed
      ? `Publication date saved for ${succeeded.length} of ${ids.length}; ${failed} failed`
      : `Publication date applied to ${succeeded.length} selected ${succeeded.length === 1 ? "piece" : "pieces"}`);
    setBulkBusy(false);
  }

  async function confirmBulkDelete() {
    const ids = [...bulkDeleteIds];
    if (!ids.length || bulkBusy) return;
    setBulkBusy(true);
    const results = await Promise.all(ids.map(async (id) => {
      try {
        const response = await fetch(`/api/pieces/${id}/archive`, { method: "POST" });
        return { id, ok: response.ok };
      } catch {
        return { id, ok: false };
      }
    }));
    const succeeded = results.filter((result) => result.ok).map((result) => result.id);
    const failed = results.length - succeeded.length;
    setChecked((current) => current.filter((id) => !succeeded.includes(id)));
    setBulkDeleteIds([]);
    setBulkDeleteOpen(false);
    await mutate();
    toast[failed ? "error" : "success"](failed
      ? `${succeeded.length} of ${ids.length} pieces deleted; ${failed} failed`
      : `${succeeded.length} selected ${succeeded.length === 1 ? "piece" : "pieces"} deleted`);
    setBulkBusy(false);
  }

  const openPreview = (piece: any) => { setSelected(piece); setSelectedDetails(null); };
  const filterBar = (
    <div className="pipeline-filter-bar">
      <div className="pipeline-platform-filter" role="group" aria-label="Filter by platform">
        <button className={!platform ? "active" : ""} onClick={() => setFilters({ platform: "", format: "" })}>All</button>
        {platforms.map((item) => <button key={item} className={platform === item ? "active" : ""} style={{ "--platform-color": platformColors[item] } as React.CSSProperties} onClick={() => { const next = platform === item ? "" : item; setFilters({ platform: next, format: selectedFormat && next && !(formatsByPlatform[next] || []).includes(selectedFormat) ? "" : selectedFormat }); }}><i />{item}</button>)}
      </div>
      <MenuSelect value={selectedFormat || "__all__"} ariaLabel="Filter by content type" className="pipeline-filter-select" options={[{ value: "__all__", label: "All content types" }, ...formatOptions]} onChange={(value) => setFilter("format", value === "__all__" ? "" : value)} />
      {view === "list" && <MenuSelect value={status || "__all__"} ariaLabel="Filter by status" className="pipeline-filter-select" options={[{ value: "__all__", label: "All statuses" }, ...statuses.map((value) => ({ value, label: labels[value], color: statusColors[value] }))]} onChange={(value) => setFilter("status", value === "__all__" ? "" : value)} />}
      <MenuSelect value={range} ariaLabel="Filter by publish date range" className="pipeline-filter-select" options={[{ value: "__current__", label: "This week" }, { value: "__all__", label: "All dates" }, { value: "__custom__", label: "Custom dates…" }, ...weeks.filter((item) => dateOnly(item.startDate) !== currentRange.from).map((item) => ({ value: item.id, label: item.weekLabel || item.id }))]} onChange={changeDateRange} />
      <MenuSelect value={datePresence} ariaLabel="Filter by publish date availability" className="pipeline-filter-select" options={[{ value: "__any__", label: "Any publish date" }, { value: "__has__", label: "Has publish date" }, { value: "__none__", label: "No publish date" }]} onChange={(value) => setFilter("datePresence", value === "__any__" ? "" : value)} />
      {range === "__custom__" && <div className="pipeline-custom-date-range"><label>From<input type="date" aria-label="Publish date from" value={customDateFrom} onChange={(event) => setCustomDateFrom(event.target.value)} /></label><label>To<input type="date" aria-label="Publish date to" value={customDateTo} onChange={(event) => setCustomDateTo(event.target.value)} /></label><button className="button" disabled={(!customDateFrom && !customDateTo) || Boolean(customDateFrom && customDateTo && customDateFrom > customDateTo)} onClick={() => setFilters({ range: "__custom__", week: "", from: customDateFrom, to: customDateTo })}>Apply dates</button></div>}
      <label className="pipeline-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search content…" /></label>
      <span className="pipeline-result-count">{pieces.length} pieces in view</span>
    </div>
  );

  return (
    <div className={`production-pipeline ${view === "kanban" ? "production-pipeline--board" : ""}`}>
      {view === "list" && <Breadcrumbs items={[{ label: "Production", href: "/production" }, { label: "Pipeline" }]} />}
      <div className="pipeline-heading">
        <div className="pipeline-title-wrap">
          {view === "list" && <p className="eyebrow">PRODUCTION PIPELINE</p>}
          <h1>Content pipeline</h1>
          {view === "list" && <p className="muted">Every piece moves from idea to publication here. Filters and view are saved in the URL.</p>}
        </div>
        <div className="pipeline-heading-actions">
          <button className="button primary pipeline-new-content" onClick={() => setCreateOpen(true)}><Plus size={16} />New content</button>
          <div className="view-toggle" aria-label="Pipeline view">
            <button className={view === "list" ? "active" : ""} onClick={() => setFilter("view", "list")}><List size={15} />List</button>
            <button className={view === "kanban" ? "active" : ""} onClick={() => setFilters({ view: "kanban", status: "" })}><Kanban size={15} />Board</button>
          </div>
        </div>
      </div>
      {range !== "__all__" && range !== "__custom__" && datePresence !== "__none__" && <ProductionKpiBar platform={platform} format={selectedFormat} weekId={week} />}
      {filterBar}
      {view === "list" && checked.length > 0 && <div className="pipeline-bulk-bar" aria-label="Bulk actions for selected content">
        <strong>{checked.length} selected</strong>
        <button className="button primary" disabled={bulkBusy} onClick={() => void bulkStatus("idea_validated")}><CheckCircle2 size={14} /> Validate selected</button>
        <button className="button" disabled={bulkBusy} onClick={() => void bulkStatus("idea")}>Un-validate</button>
        <label className="pipeline-bulk-date"><span>Set publish date</span><input type="date" aria-label="Publication date for selected content" value={bulkDate} disabled={bulkBusy} onChange={(event) => setBulkDate(event.target.value)} /></label>
        <button className="button" disabled={bulkBusy || !bulkDate} onClick={() => void applyBulkPublishDate()}>{bulkBusy ? "Saving…" : "Apply to selected"}</button>
        <button className="button danger" disabled={bulkBusy} onClick={() => { setBulkDeleteIds([...checked]); setBulkDeleteOpen(true); }}><Trash2 size={14} /> Delete selected</button>
        <button className="button" disabled={bulkBusy} onClick={() => setChecked([])}>Clear</button>
      </div>}
      {view === "list" ? (
        !pieces.length ? <EmptyState title="No content matches these filters" /> :
          <div className="table-wrap glass pipeline-list-view"><table><thead><tr><th className="pipeline-check-cell"><input type="checkbox" aria-label="Select all" checked={pieces.length > 0 && checked.length === pieces.length} onChange={(e) => setChecked(e.target.checked ? pieces.map((p: any) => p.id) : [])} /></th><th>Title</th><th>Platform</th><th>Content type</th><th>Status</th><th>Script</th><th>Production date</th><th>Publish date</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{pieces.map((piece: any) => <tr key={piece.id} className={checked.includes(piece.id) ? "is-checked" : ""}>
              <td className="pipeline-check-cell"><input type="checkbox" aria-label={`Select ${piece.title || "content"}`} checked={checked.includes(piece.id)} onChange={(e) => setChecked((cur) => e.target.checked ? [...cur, piece.id] : cur.filter((id) => id !== piece.id))} /></td>
              <td><button className="pipeline-title-link" onClick={() => openPreview(piece)}>{piece.title || "Untitled content"}</button></td>
              <td><PlatformMarks platforms={piece.platform || []} /></td><td>{formatLabels[piece.format] || piece.format}</td>
              <td><MenuSelect value={piece.status} ariaLabel={`Change status for ${piece.title || "content"}`} className="pipeline-status-select" options={allowedStatuses(piece.status)} onChange={(next) => { void updateStatus(piece.id, next); }} /></td>
              <td>{piece.scripts?.length ? `${piece.scripts[0]?.wordCount || 0} words` : "No script"}{needsRework(piece).length > 0 && <span className="pipeline-rework-badge" title={`Failed review: ${needsRework(piece).map((f) => f.replace('review_', '')).join(', ')}`}>Needs rework</span>}</td>
              <td className="pipeline-publish-date-cell"><input type="date" aria-label={`Production date for ${piece.title || "content"}`} value={piece.productionDate ? new Date(piece.productionDate).toISOString().slice(0, 10) : ""} disabled={savingPublishDateIds.includes(piece.id)} onChange={(event) => { void updateProductionDate(piece.id, event.target.value); }} /></td>
              <td className="pipeline-publish-date-cell"><input type="date" aria-label={`Publish date for ${piece.title || "content"}`} value={piece.plannedPublishAt ? new Date(piece.plannedPublishAt).toISOString().slice(0, 10) : ""} disabled={savingPublishDateIds.includes(piece.id)} onChange={(event) => { void updatePublishDate(piece.id, event.target.value); }} /><span className="pipeline-publish-date-state" aria-live="polite">{savingPublishDateIds.includes(piece.id) ? "Saving…" : ""}</span></td>
              <td className="pipeline-actions-cell"><PieceActions piece={piece} onDuplicate={() => startAction(piece, "duplicate")} onDelete={() => startAction(piece, "delete")} onStatus={(next) => { void updateStatus(piece.id, next); }} /></td>
            </tr>)}</tbody></table></div>
      ) : (
        <div className="pipeline-board" aria-label="Content kanban board">
          {statuses.map((stage) => {
            const columnPieces = pieces.filter((piece: any) => piece.status === stage);
            return <section
              className={`pipeline-stage${dragOverStage === stage ? " is-drop-target" : ""}`}
              key={stage}
              aria-label={`${labels[stage]}: ${columnPieces.length} pieces`}
              onDragOver={(event) => {
                if (!draggedPieceId.current) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                setDragOverStage(stage);
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragOverStage((current) => current === stage ? null : current);
              }}
              onDrop={(event) => {
                event.preventDefault();
                const id = event.dataTransfer.getData("text/plain") || draggedPieceId.current;
                const piece = pieces.find((item: any) => item.id === id);
                setDragOverStage(null);
                draggedPieceId.current = null;
                setDraggingPiece(null);
                if (!piece || piece.status === stage) return;
                droppedPiece.current = true;
                window.setTimeout(() => { droppedPiece.current = false; }, 500);
                void updateStatus(piece.id, stage);
              }}
            >
              <header className="pipeline-stage-head"><span className="pipeline-stage-dot" style={{ background: statusColors[stage], "--stage-color": statusColors[stage] } as React.CSSProperties} /><h2>{labels[stage]}</h2><b>{counts[stage] || 0}</b></header>
              <div className="pipeline-stage-scroll" tabIndex={0} aria-label={`Scroll ${labels[stage]} content`}>
                {columnPieces.length ? columnPieces.map((piece: any) => <article
                  className={`pipeline-piece${draggingPiece === piece.id ? " is-dragging" : ""}`}
                  key={piece.id}
                  draggable
                  onDragStart={(event: DragEvent<HTMLElement>) => {
                    if ((event.target as HTMLElement).closest(".pipeline-piece-status, .pipeline-piece-menu")) {
                      event.preventDefault();
                      return;
                    }
                    draggedPieceId.current = piece.id;
                    setDraggingPiece(piece.id);
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", piece.id);
                    setDragOverStage(null);
                  }}
                  onDragEnd={() => {
                    draggedPieceId.current = null;
                    setDraggingPiece(null);
                    setDragOverStage(null);
                  }}
                >
                <button className="pipeline-piece-open" onClick={() => {
                  if (droppedPiece.current) { droppedPiece.current = false; return; }
                  openPreview(piece);
                }} aria-label={`Preview ${piece.title || "untitled content"}`}>
                  <strong>{piece.title || "Untitled content"}</strong>
                  <span className="pipeline-piece-platforms"><PlatformMarks platforms={piece.platform || []} />{formatLabels[piece.format] || piece.format}</span>
                  {piece.scripts?.[0]?.wordCount ? <small>{piece.scripts[0].wordCount} words</small> : null}
                  {needsRework(piece).length > 0 && <span className="pipeline-rework-badge" title={`Failed review: ${needsRework(piece).map((f) => f.replace('review_', '')).join(', ')}`}>Needs rework</span>}
                </button>
                <MenuSelect value={piece.status} ariaLabel={`Move ${piece.title || "content"} to another status`} className="pipeline-piece-status" options={allowedStatuses(piece.status)} onChange={(next) => { void updateStatus(piece.id, next); }} />
                <div className="pipeline-piece-menu"><PieceActions piece={piece} onDuplicate={() => startAction(piece, "duplicate")} onDelete={() => startAction(piece, "delete")} onStatus={(next) => { void updateStatus(piece.id, next); }} /></div>
              </article>) : <p className="pipeline-stage-empty">{dragOverStage === stage ? "Drop to move here" : "Nothing here yet"}</p>}
              </div>
            </section>;
          })}
        </div>
      )}
      {selected && <ViewportBackdrop className="pipeline-peek-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
        <section className="pipeline-peek" role="dialog" aria-modal="true" aria-label="Content preview">
          <header className="pipeline-peek-head"><div><p className="eyebrow">CONTENT PREVIEW</p><div className="pipeline-peek-title-line"><h2>{selectedDetails?.title || selected.title || "Untitled content"}</h2><Link href={`/content/${selected.id}`} aria-label="Open full content page" title="Open full page"><ExternalLink size={16} /></Link></div></div><button className="icon-button" onClick={() => setSelected(null)} aria-label="Close preview"><X size={18} /></button></header>
          {detailsLoading ? <div className="skeleton-block" /> : <>
            <div className="pipeline-peek-controls"><MenuSelect value={selectedDetails?.status || selected.status} ariaLabel="Change content status" className="pipeline-status-select" options={allowedStatuses(selectedDetails?.status || selected.status)} onChange={(next) => { void updateStatus(selected.id, next); }} /><PlatformMarks platforms={selectedDetails?.platform || selected.platform || []} /><span>{formatLabels[selectedDetails?.format || selected.format] || selected.format}</span></div>
            {(selectedDetails?.pillar || selectedDetails?.idea) && <p className="pipeline-peek-pillar">Pillar · <Link href={`/pillars/${(selectedDetails.pillar || selectedDetails.idea).id}`}>{(selectedDetails.pillar || selectedDetails.idea).title}</Link></p>}
            <div className="pipeline-peek-brief">{[["Angle", selectedDetails?.angle], ["Who", selectedDetails?.who], ["Pain", selectedDetails?.pain], ["Why", selectedDetails?.why]].map(([label, value]) => <div key={String(label)}><span className="eyebrow">{label}</span><p>{value || "Not defined yet"}</p></div>)}</div>
            <section className="pipeline-peek-script"><div><h3>Latest script</h3>{selectedDetails?.scripts?.[0]?.version && <span>v{selectedDetails.scripts[0].version}</span>}</div><p>{selectedDetails?.scripts?.[0]?.body || "No script saved yet."}</p></section>
            {selectedDetails?.coreIdea && <section className="pipeline-peek-script"><h3>Frame</h3><p><strong>{selectedDetails.coreIdea.angle || selectedDetails.coreIdea.thesis}</strong></p>{selectedDetails.coreIdea.beats?.map((beat: any, index: number) => <div key={`${index}-${beat.name}`}><b>{index + 1}. {beat.name}</b>{beat.point && <p>→ {beat.point}</p>}<p className="muted">{beat.cues?.join(" · ")}</p></div>)}</section>}
            {needsRework(selectedDetails || selected).length > 0 && (
              <section className="pipeline-peek-script pipeline-peek-rework">
                <h3>Failed review</h3>
                <p className="muted">The reviewer agent rejected this script and the automatic rewrite didn't clear every violation. Read before shooting.</p>
                <ul>
                  {((selectedDetails || selected)?.scripts?.[0]?.reviewReport?.violations || [])
                    .filter((v: any) => v.severity === 'blocking')
                    .map((v: any, i: number) => (
                      <li key={i}><strong>{v.rule}</strong>: {v.why}{v.quote ? <> — <em>"{v.quote}"</em></> : null}</li>
                    ))}
                </ul>
              </section>
            )}
            {selectedDetails?.notesText && <section className="pipeline-peek-script"><h3>Production notes</h3><p>{selectedDetails.notesText}</p></section>}
          </>}
          <footer className="pipeline-peek-footer"><button className="button" onClick={() => setSelected(null)}>Back to board</button><Link className="button primary" href={`/content/${selected.id}`}>Open full page <ArrowUpRight size={15} /></Link></footer>
        </section>
      </ViewportBackdrop>}
      {actionMode && actionPiece && <ViewportBackdrop className="pipeline-action-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !actionBusy) setActionMode(null); }}>
        <section className="pipeline-action-dialog" role="dialog" aria-modal="true" aria-labelledby="pipeline-action-title">
          <header><div><p className="eyebrow">{actionMode === "duplicate" ? "MAKE A VARIANT" : "REMOVE FROM PIPELINE"}</p><h2 id="pipeline-action-title">{actionMode === "duplicate" ? "Duplicate this idea" : "Delete this content?"}</h2></div><button className="icon-button" onClick={() => setActionMode(null)} aria-label="Close" disabled={actionBusy}><X size={17} /></button></header>
          {actionMode === "duplicate" ? <>
            <p className="muted">The brief and pillar link are copied. This starts as a fresh idea; scripts, tasks, assets, and performance stay with the original. Move each version through the pipeline independently.</p>
            <label>Title<input value={duplicateTitle} onChange={(event) => setDuplicateTitle(event.target.value)} autoFocus /></label>
            <div className="pipeline-duplicate-fields">
              <label>Platform<MenuSelect value={duplicatePlatform} ariaLabel="Platform for duplicate" className="pipeline-action-select" options={platforms.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }))} onChange={(value) => { setDuplicatePlatform(value); setDuplicateFormat((formatsByPlatform[value] || ["short"])[0]); }} /></label>
              <label>Content type<MenuSelect value={duplicateFormat} ariaLabel="Content type for duplicate" className="pipeline-action-select" options={(formatsByPlatform[duplicatePlatform] || []).map((value) => ({ value, label: formatLabels[value] || value }))} onChange={setDuplicateFormat} /></label>
            </div>
          </> : <p className="muted">“{actionPiece.title || "Untitled content"}” will disappear from the active pipeline. Its linked records are kept in the database.</p>}
          <footer><button className="button" onClick={() => setActionMode(null)} disabled={actionBusy}>Cancel</button><button className={`button ${actionMode === "delete" ? "danger" : "primary"}`} onClick={() => void submitPieceAction()} disabled={actionBusy || (actionMode === "duplicate" && !duplicateTitle.trim())}>{actionBusy ? "Working…" : actionMode === "duplicate" ? <><Copy size={15} /> Create duplicate</> : <><Trash2 size={15} /> Delete content</>}</button></footer>
        </section>
      </ViewportBackdrop>}
      {bulkDeleteOpen && <ViewportBackdrop className="pipeline-action-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !bulkBusy) setBulkDeleteOpen(false); }}>
        <section className="pipeline-action-dialog" role="dialog" aria-modal="true" aria-labelledby="pipeline-bulk-delete-title">
          <header><div><p className="eyebrow">REMOVE FROM PIPELINE</p><h2 id="pipeline-bulk-delete-title">Delete {bulkDeleteIds.length} selected {bulkDeleteIds.length === 1 ? "piece" : "pieces"}?</h2></div><button className="icon-button" onClick={() => setBulkDeleteOpen(false)} aria-label="Close" disabled={bulkBusy}><X size={17} /></button></header>
          <p className="muted">Only the {bulkDeleteIds.length === 1 ? "selected piece" : `${bulkDeleteIds.length} selected pieces`} will be removed from the active pipeline. This is a recoverable archive; linked records are kept.</p>
          <footer><button className="button" onClick={() => setBulkDeleteOpen(false)} disabled={bulkBusy}>Cancel</button><button className="button danger" onClick={() => void confirmBulkDelete()} disabled={bulkBusy}>{bulkBusy ? "Deleting…" : <><Trash2 size={15} /> Delete selected</>}</button></footer>
        </section>
      </ViewportBackdrop>}
      {createOpen && <ViewportBackdrop className="pipeline-action-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !createBusy) setCreateOpen(false); }}>
        <form className="pipeline-action-dialog pipeline-create-dialog" role="dialog" aria-modal="true" aria-labelledby="pipeline-create-title" onSubmit={(event) => { event.preventDefault(); void createPiece(); }}>
          <header><div><p className="eyebrow">PRODUCTION PIPELINE</p><h2 id="pipeline-create-title">New content</h2></div><button type="button" className="icon-button" onClick={() => setCreateOpen(false)} aria-label="Close" disabled={createBusy}><X size={17} /></button></header>
          <p className="muted">Capture the idea now. You can build the script and production details later.</p>
          <label>Working title<input value={newTitle} onChange={(event) => setNewTitle(event.target.value)} placeholder="What is this piece about?" autoFocus required /></label>
          <label className="pipeline-create-idea-label">Idea / rough notes<textarea value={newIdea} onChange={(event) => setNewIdea(event.target.value)} placeholder="The point you want to make, an observation, or a raw take…" rows={4} /></label>
          <div className="pipeline-create-fields">
            <label>Platform<MenuSelect value={newPlatform} ariaLabel="New content platform" className="pipeline-action-select" options={platforms.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1), color: platformColors[value] }))} onChange={(value) => { setNewPlatform(value); setNewFormat((formatsByPlatform[value] || ["short"])[0]); }} /></label>
            <label>Content type<MenuSelect value={newFormat} ariaLabel="New content type" className="pipeline-action-select" options={(formatsByPlatform[newPlatform] || ["short"]).map((value) => ({ value, label: formatLabels[value] || value }))} onChange={setNewFormat} /></label>
      <label>Starting status<MenuSelect value={newStatus} ariaLabel="New content starting status" className="pipeline-action-select" options={CONTENT_CREATION_STATUS_VALUES.map((value) => ({ value, label: CONTENT_CREATION_STATUS_META[value].label, color: CONTENT_CREATION_STATUS_META[value].color }))} onChange={setNewStatus} /></label>
            <label>Pillar (optional)<MenuSelect value={newPillarId || "__none__"} ariaLabel="Link new content to a pillar" className="pipeline-action-select" options={[{ value: "__none__", label: "Standalone draft" }, ...pillarOptions.map((item) => ({ value: item.id, label: item.title }))]} onChange={(value) => setNewPillarId(value === "__none__" ? "" : value)} /></label>
          </div>
          <footer><button type="button" className="button" onClick={() => setCreateOpen(false)} disabled={createBusy}>Cancel</button><button type="submit" className="button primary" disabled={createBusy || !newTitle.trim()}>{createBusy ? "Creating…" : <><Plus size={15} />Create content</>}</button></footer>
        </form>
      </ViewportBackdrop>}
    </div>
  );
}

function PieceActions({ piece, onDuplicate, onDelete, onStatus }: { piece: any; onDuplicate: () => void; onDelete: () => void; onStatus: (next: string) => void }) {
  return <DropdownMenu.Root>
    <DropdownMenu.Trigger asChild><button type="button" className="pipeline-piece-actions-trigger" aria-label={`Actions for ${piece.title || "untitled content"}`} onClick={(event) => event.stopPropagation()}><MoreHorizontal size={17} /></button></DropdownMenu.Trigger>
    <DropdownMenu.Portal><DropdownMenu.Content className="saas-menu-content pipeline-piece-actions-menu" align="end" sideOffset={5} collisionPadding={10} onClick={(event) => event.stopPropagation()}>
      {piece.status === "idea" && <DropdownMenu.Item className="saas-menu-item" onSelect={() => onStatus("idea_validated")}><CheckCircle2 size={14} /><span>Validate idea</span></DropdownMenu.Item>}
      {piece.status === "idea_validated" && <DropdownMenu.Item className="saas-menu-item" onSelect={() => onStatus("idea")}><Undo2 size={14} /><span>Un-validate (back to Idea)</span></DropdownMenu.Item>}
      <DropdownMenu.Item className="saas-menu-item" onSelect={onDuplicate}><Copy size={14} /><span>Duplicate idea</span></DropdownMenu.Item>
      <DropdownMenu.Separator className="pipeline-actions-separator" />
      <DropdownMenu.Item className="saas-menu-item pipeline-delete-item" onSelect={onDelete}><Trash2 size={14} /><span>Delete content…</span></DropdownMenu.Item>
    </DropdownMenu.Content></DropdownMenu.Portal>
  </DropdownMenu.Root>;
}

function PlatformMarks({ platforms: values }: { platforms: string[] }) {
  return <span className="pipeline-platform-marks">{values.map((name) => <span key={name} data-platform={name} style={{ "--platform-color": platformColors[name] || "#888" } as React.CSSProperties}>{name}</span>)}</span>;
}


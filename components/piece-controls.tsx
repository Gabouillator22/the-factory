"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import MenuSelect, { type MenuOption } from "./menu-select";
import { useFormats } from "../lib/use-formats";
import InfoHint from "./ui/info-hint";
const platforms = ["instagram", "youtube", "x", "linkedin", "tiktok"];
const statuses = [
  "idea",
  "idea_validated",
  "writing",
  "scripted",
  "script_approved",
  "ready_to_shoot",
  "shot",
  "ready_to_edit",
  "editing",
  "ready_to_post",
  "posted",
];
const labels: Record<string, string> = { idea: "Idea", idea_validated: "Idea validated", writing: "Writing", scripted: "Scripted", script_approved: "Script approved", ready_to_shoot: "Ready to shoot", shot: "Shot", ready_to_edit: "Ready to edit", editing: "Editing", ready_to_post: "Ready to post", posted: "Posted" };
const legacyLabels: Record<string, string> = { backlog: "Backlog (legacy)", script_validated: "Script validated (legacy)", to_shoot: "To shoot (legacy)", in_edit: "In edit (legacy)", edited: "Edited (legacy)", in_review: "In review (legacy)", approved: "Approved (legacy)", scheduled: "Scheduled (legacy)", analyzed: "Analyzed (legacy)", recycled: "Recycled (legacy)" };
const statusColors: Record<string, string> = { idea: "var(--ui-color-d9b33c)", idea_validated: "var(--ui-color-b7c23c)", writing: "var(--ui-color-d9a23c)", scripted: "var(--ui-color-d9a23c)", script_approved: "var(--ui-color-d9a23c)", ready_to_shoot: "var(--ui-color-d97a3c)", shot: "var(--ui-color-5b9bd5)", ready_to_edit: "var(--ui-color-5b9bd5)", editing: "var(--ui-color-5b9bd5)", ready_to_post: "var(--ui-color-55a36b)", posted: "var(--ui-color-55a36b)" };
const platformColors: Record<string, string> = { instagram: "var(--ui-color-d6487a)", youtube: "var(--ui-color-e5484d)", x: "var(--ui-color-a7aaa7)", linkedin: "var(--ui-color-3b82c4)", tiktok: "var(--ui-color-2dd9cc)" };
export default function PieceControls({
  pieceId,
  platform,
  format,
  status,
}: {
  pieceId: string;
  platform: string[];
  format: string;
  status: string;
}) {
  const router = useRouter();
  const [state, setState] = useState({
    platform: platform[0] || "instagram",
    format,
    status,
  });
  const [busy, setBusy] = useState(false);
  const availableStatuses = state.status in legacyLabels
    ? [...statuses, state.status]
    : statuses;
  const statusOptions: MenuOption[] = availableStatuses.map((value) => ({ value, label: labels[value] || legacyLabels[value] || value.replaceAll("_", " "), color: statusColors[value] || "var(--ui-color-8b9690)" }));
  const platformOptions: MenuOption[] = platforms.map((value) => ({ value, label: value, color: platformColors[value] }));
  const fm = useFormats();
  const platformFormats = fm.options(state.platform);
  // A piece keeps its format even if it was archived in Settings.
  const formatOptions: MenuOption[] = platformFormats.some((o) => o.value === state.format) ? platformFormats : [{ value: state.format, label: fm.labelOf(state.platform, state.format) }, ...platformFormats];
  async function save(patch: Record<string, string>) {
    setBusy(true);
    try {
      const url =
        "status" in patch
          ? `/api/pieces/${pieceId}/transition`
          : `/api/pieces/${pieceId}`;
      const body = "status" in patch ? { ...patch, createdBy: "human" } : patch;
      const response = await fetch(url, {
        method: "status" in patch ? "POST" : "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Update failed");
      setState((current) => ({ ...current, ...patch }));
      if ("status" in patch) router.refresh();
      toast.success("Content updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="piece-controls">
      <label>
        <span className="piece-control-label">Status <InfoHint>Changes are recorded in the content history.</InfoHint></span>
        <MenuSelect disabled={busy} value={state.status} ariaLabel="Content status" className="piece-control-menu" options={statusOptions} onChange={(value) => save({ status: value })} />
      </label>
      <label>
        Platform
        <MenuSelect disabled={busy} value={state.platform} ariaLabel="Content platform" className="piece-control-menu" options={platformOptions} onChange={(value) => save({ platform: value })} />
      </label>
      <label>
        Format
        <MenuSelect disabled={busy} value={state.format} ariaLabel="Content format" className="piece-control-menu" options={formatOptions} onChange={(value) => save({ format: value })} />
      </label>
    </div>
  );
}

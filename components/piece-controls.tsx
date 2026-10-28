"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import MenuSelect, { type MenuOption } from "./menu-select";
const platforms = ["instagram", "youtube", "x", "linkedin", "tiktok"];
const formats = [
  "short",
  "carousel_designed",
  "carousel_thread",
  "tweet",
  "x_thread",
  "youtube_long",
  "linkedin_post",
  "newsletter",
];
const statuses = [
  "idea",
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
const labels: Record<string, string> = { idea: "Idea", writing: "Writing", scripted: "Scripted", script_approved: "Script approved", ready_to_shoot: "Ready to shoot", shot: "Shot", ready_to_edit: "Ready to edit", editing: "Editing", ready_to_post: "Ready to post", posted: "Posted" };
const legacyLabels: Record<string, string> = { backlog: "Backlog (legacy)", script_validated: "Script validated (legacy)", to_shoot: "To shoot (legacy)", in_edit: "In edit (legacy)", edited: "Edited (legacy)", in_review: "In review (legacy)", approved: "Approved (legacy)", scheduled: "Scheduled (legacy)", analyzed: "Analyzed (legacy)", recycled: "Recycled (legacy)" };
const statusColors: Record<string, string> = { idea: "#C9A84C", writing: "#D88949", scripted: "#5B9BD5", script_approved: "#8589D8", ready_to_shoot: "#55A980", shot: "#3F9E9A", ready_to_edit: "#A77AC4", editing: "#D2769D", ready_to_post: "#8CA74C", posted: "#55A36B" };
const platformColors: Record<string, string> = { instagram: "#D6487A", youtube: "#E5484D", x: "#A7AAA7", linkedin: "#3B82C4", tiktok: "#2DD9CC" };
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
  const statusOptions: MenuOption[] = availableStatuses.map((value) => ({ value, label: labels[value] || legacyLabels[value] || value.replaceAll("_", " "), color: statusColors[value] || "#8b9690" }));
  const platformOptions: MenuOption[] = platforms.map((value) => ({ value, label: value, color: platformColors[value] }));
  const formatOptions: MenuOption[] = formats.map((value) => ({ value, label: value.replaceAll("_", " ") }));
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
        Status
        <MenuSelect disabled={busy} value={state.status} ariaLabel="Content status" className="piece-control-menu" options={statusOptions} onChange={(value) => save({ status: value })} />
        <small>Choose the current stage. Changes are recorded in the content history.</small>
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

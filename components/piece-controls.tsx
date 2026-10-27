"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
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
        <select
          disabled={busy}
          value={state.status}
          onChange={(e) => save({ status: e.target.value })}
        >
          {availableStatuses.map((s) => (
            <option value={s} key={s}>
              {labels[s] || legacyLabels[s] || s.replaceAll("_", " ")}
            </option>
          ))}
        </select>
        <small>Choose the current stage. Changes are recorded in the content history.</small>
      </label>
      <label>
        Platform
        <select
          disabled={busy}
          value={state.platform}
          onChange={(e) => save({ platform: e.target.value })}
        >
          {platforms.map((s) => (
            <option value={s} key={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <label>
        Format
        <select
          disabled={busy}
          value={state.format}
          onChange={(e) => save({ format: e.target.value })}
        >
          {formats.map((s) => (
            <option value={s} key={s}>
              {s.replaceAll("_", " ")}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

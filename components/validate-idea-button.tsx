"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Undo2 } from "lucide-react";
import { toast } from "sonner";

// Idea -> Idea validated is a human decision. Validated means: chosen, everything checked, ready to go
// into production. Shown only while the piece is still at the idea stage.
export default function ValidateIdeaButton({ pieceId, status }: { pieceId: string; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  if (status !== "idea" && status !== "idea_validated") return null;
  const validated = status === "idea_validated";
  async function move(next: string) {
    setBusy(true);
    try {
      const r = await fetch(`/api/pieces/${pieceId}/transition`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: next, createdBy: "human" }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Could not change the status");
      toast.success(next === "idea_validated" ? "Idea validated" : "Moved back to Idea");
      router.refresh();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not change the status"); } finally { setBusy(false); }
  }
  return validated
    ? <button className="button" disabled={busy} onClick={() => move("idea")}><Undo2 size={15} /> Un-validate</button>
    : <button className="button primary" disabled={busy} onClick={() => move("idea_validated")}><CheckCircle2 size={15} /> Validate idea</button>;
}

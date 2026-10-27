"use client";
import { useState } from "react";
import { Lightbulb } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
export default function PromotePillarButton({ pieceId }: { pieceId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function promote() {
    setBusy(true);
    try {
      const r = await fetch(`/api/pieces/${pieceId}/promote`, {
        method: "POST",
      });
      const b = await r.json();
      if (!r.ok) throw new Error(b.error || "Could not promote");
      toast.success(
        b.existing ? "Pillar already exists" : "Content promoted to pillar",
      );
      router.push(`/pillars/${b.idea.id}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not promote");
    } finally {
      setBusy(false);
    }
  }
  return (
    <button className="button" onClick={promote} disabled={busy}>
      <Lightbulb size={15} />
      {busy ? "Promoting…" : "Promote to pillar"}
    </button>
  );
}

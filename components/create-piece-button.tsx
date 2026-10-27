"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
export default function CreatePieceButton({ ideaId }: { ideaId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function create() {
    setBusy(true);
    const r = await fetch(`/api/ideas/${ideaId}/piece`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ platform: "instagram" }),
    });
    const j = await r.json();
    setBusy(false);
    if (r.ok) {
      toast.success("Content created and ready to prepare");
      router.push(`/content/${j.id}`);
    } else toast.error(j.error || "Content creation failed");
  }
  return (
    <button className="button" onClick={create} disabled={busy}>
      <Plus size={14} />
      {busy ? "Creating…" : "Create Instagram content"}
    </button>
  );
}

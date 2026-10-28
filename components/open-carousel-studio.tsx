"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Layers } from "lucide-react";
import { toast } from "sonner";

// Creates (or reopens) the carousel linked to this piece, seeds slides with the carousel writer the
// first time, and opens the Carousel Studio.
export default function OpenCarouselStudio({ pieceId }: { pieceId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function open() {
    setBusy(true);
    try {
      const r = await fetch("/api/studio/carousel/from-piece", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pieceId }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Could not open the studio");
      if (j.seedError) toast.error(`Studio opened, but the slides were not written: ${j.seedError}`);
      router.push(`/carrousels/${j.carouselId}/studio`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not open the studio"); setBusy(false); }
  }
  return <button className="button primary" disabled={busy} onClick={open}>{busy ? <><Loader2 size={15} className="cw-spin" /> Opening studio…</> : <><Layers size={15} /> Open Carousel Studio</>}</button>;
}

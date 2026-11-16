"use client";
import { useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import { FactoryShell } from "../../../components/factory-shell";
import { GlassCard } from "../../../components/ui";

const fetcher = (url: string) => fetch(url).then((response) => response.json());
export default function Page() {
  const { data, mutate } = useSWR("/api/lifesium/character", fetcher);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function upload(file?: File) {
    if (!file) return;
    setBusy(true); setMessage("");
    const form = new FormData(); form.set("photo", file);
    const response = await fetch("/api/lifesium/character/photo", { method: "POST", body: form });
    const result = await response.json();
    setMessage(response.ok ? "Photo saved on this machine." : result.error || "Could not upload photo.");
    setBusy(false); if (response.ok) mutate();
  }
  const portrait = data?.character?.portraitUrl;
  return <FactoryShell><div className="lifesium-page"><div className="page-head"><div><p className="eyebrow">Settings · Cast</p><h1>Your portrait</h1></div><Link className="button" href="/character">Character</Link></div>
    <GlassCard className="life-card self-photo-card"><div className="character-medallion">{portrait ? <img src={portrait} alt="Your current portrait" /> : <span className="character-silhouette" />}</div><div><h2>{portrait ? "Current photo" : "No photo yet"}</h2><p className="muted">Upload a photo to personalize your character on this machine.</p><label className="button primary capture-input">{busy ? "Uploading…" : "Upload a photo"}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(event) => upload(event.target.files?.[0])} /></label>{message && <p role="status">{message}</p>}</div></GlassCard>
  </div></FactoryShell>;
}

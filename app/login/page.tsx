"use client";

import { FormEvent, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Wordmark } from "../../components/gta/wordmark";

export default function LoginPage() {
  const search = useSearchParams();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to sign in.");
      const next = search.get("next") || "/today";
      window.location.assign(next.startsWith("/") && !next.startsWith("//") ? next : "/today");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }
  return <main className="lyfe-login min-h-screen px-5 py-10">
    <section className="glass mx-auto mt-[12vh] w-full max-w-[420px] rounded-3xl p-8">
      <Wordmark className="mb-8" />
      <p className="eyebrow">PRIVATE PLAYER ACCESS</p>
      <h1 className="mb-2 text-3xl font-semibold">Sign in</h1>
      <p className="muted mb-7">Your life board is protected by your private access key.</p>
      <form onSubmit={submit} className="grid gap-4">
        <label className="grid gap-2 text-sm">Password<input autoFocus autoComplete="current-password" type="password" required maxLength={1024} value={password} onChange={(event) => setPassword(event.target.value)} className="glass-control rounded-xl px-4 py-3 text-base" /></label>
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        <button disabled={busy} className="button primary min-h-11 justify-center" type="submit">{busy ? "Checking…" : "Enter L.Y.F.E"}</button>
      </form>
    </section>
  </main>;
}

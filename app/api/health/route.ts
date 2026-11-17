import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
/** Public, no secrets: tells whether the login is configured and whether the stored hash is well formed. */
export function GET() {
  const raw = process.env.ADMIN_PASSWORD_HASH || "";
  const hash = raw.trim();
  const hashFormat = !hash ? "missing" : /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(hash) ? (raw !== hash ? "ok (stray whitespace ignored)" : "ok") : `invalid (length ${hash.length}, expected 60)`;
  const sessionSecret = Boolean(process.env.SESSION_SECRET || process.env.NEXTAUTH_SECRET);
  return NextResponse.json({ ok: true, version: process.env.RENDER_GIT_COMMIT?.slice(0, 12) || "local", auth: { disabled: process.env.AUTH_DISABLED === "true", hashFormat, sessionSecret } }, { headers: { "cache-control": "no-store" } });
}

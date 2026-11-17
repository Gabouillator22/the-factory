import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
/** Public, no secrets: tells whether the login is configured and whether the stored hash is well formed. */
export function GET() {
  const hash = process.env.ADMIN_PASSWORD_HASH || "";
  const hashFormat = !hash ? "missing" : /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(hash) ? "ok" : `invalid (length ${hash.length}, expected 60)`;
  const sessionSecret = Boolean(process.env.SESSION_SECRET || process.env.NEXTAUTH_SECRET);
  return NextResponse.json({ ok: true, version: process.env.RENDER_GIT_COMMIT?.slice(0, 12) || "local", auth: { hashFormat, sessionSecret } }, { headers: { "cache-control": "no-store" } });
}

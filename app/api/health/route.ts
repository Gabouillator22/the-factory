import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export function GET() {
  return NextResponse.json({ ok: true, version: process.env.RENDER_GIT_COMMIT?.slice(0, 12) || "local" }, { headers: { "cache-control": "no-store" } });
}

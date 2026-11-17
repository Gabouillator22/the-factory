import { compare } from "bcryptjs";
import { z } from "zod";
import { NextResponse } from "next/server";
import { createSessionToken, hasAuthConfiguration, SESSION_COOKIE, SESSION_TTL_SECONDS, sameOrigin } from "../../../../lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const attempts = new Map<string, { count: number; lockedUntil: number }>();
const MAX_TRACKED_CLIENTS = 5000;
const loginSchema = z.object({ password: z.string().min(1).max(1024) }).strict();

function clientKey(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  if (!hasAuthConfiguration()) return NextResponse.json({ error: "Login is not configured on this server." }, { status: 503 });
  const key = clientKey(request);
  const now = Date.now();
  const state = attempts.get(key);
  if (state && state.lockedUntil > now) return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429, headers: { "retry-after": String(Math.ceil((state.lockedUntil - now) / 1000)) } });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  const { password } = parsed.data;
  const hash = (process.env.ADMIN_PASSWORD_HASH || "").trim();
  let valid = false;
  try { valid = await compare(password, hash); } catch { valid = false; }
  if (!valid) {
    const count = (state?.count || 0) + 1;
    const delay = count >= 5 ? Math.min(15 * 60_000, 30_000 * 2 ** Math.min(count - 5, 5)) : 0;
    attempts.set(key, { count, lockedUntil: now + delay });
    if (attempts.size > MAX_TRACKED_CLIENTS) attempts.delete(attempts.keys().next().value as string);
    return NextResponse.json({ error: "Invalid email or password." }, { status: delay ? 429 : 401 });
  }
  attempts.delete(key);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, createSessionToken(now), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_TTL_SECONDS });
  return response;
}

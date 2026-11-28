import { NextRequest, NextResponse } from "next/server";
const SESSION_COOKIE = "factory_session";

async function secureEqual(left: string, right: string) {
  const encoder = new TextEncoder();
  const digest = async (value: string) => crypto.subtle.digest("SHA-256", encoder.encode(value));
  const [a, b] = await Promise.all([digest(left), digest(right)]);
  const bytesA = new Uint8Array(a);
  const bytesB = new Uint8Array(b);
  let difference = 0;
  for (let index = 0; index < bytesA.length; index += 1) difference |= bytesA[index] ^ bytesB[index];
  return difference === 0;
}

async function validSession(token: string) {
  const secret = process.env.SESSION_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  try {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    const signature = Uint8Array.from(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(parts[1].length / 4) * 4, "=")), (char) => char.charCodeAt(0));
    if (!await crypto.subtle.verify("HMAC", key, signature, new TextEncoder().encode(parts[0]))) return false;
    const claims = JSON.parse(atob(parts[0].replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(parts[0].length / 4) * 4, "="))) as { exp?: number; iat?: number };
    return Number.isFinite(claims.exp) && Number(claims.exp) > Date.now() && Number(claims.iat) <= Date.now() + 60_000 ? Number(claims.exp) : null;
  } catch {
    return false;
  }
}

function hasSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const host = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || request.headers.get("host");
    const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || request.nextUrl.protocol.replace(":", "");
    return new URL(origin).origin === `${proto}://${host}`;
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // Login is opt-in everywhere (Gabriel's decision, 2026-11-28): set AUTH_ENABLED=true to require the password again.
  // Same switch as scripts/start-production.js and /api/health.
  const authEnabled = process.env.AUTH_ENABLED === "true";
  if (!authEnabled && pathname === "/login") return NextResponse.redirect(new URL("/today", request.url));
  const publicPaths = ["/login", "/setup-required", "/manifest.webmanifest", "/sw.js", "/offline.html", "/api/health"];
  if (publicPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`)) || pathname.startsWith("/_next/") || pathname.startsWith("/icons/")) return NextResponse.next();

  if (pathname.startsWith("/api/cron/")) {
    const expected = process.env.CRON_SECRET;
    const supplied = request.headers.get("authorization") || "";
    if (!expected || !await secureEqual(supplied, `Bearer ${expected}`)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/webhooks/")) return NextResponse.next();
  if (!authEnabled) return pathname === "/login" ? NextResponse.redirect(new URL("/today", request.url)) : NextResponse.next();
  if (pathname.startsWith("/api/auth/")) {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method) && !hasSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const sessionExpiry = token ? await validSession(token) : null;
  const authenticated = Boolean(sessionExpiry);
  if (!authenticated) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const login = new URL("/login", request.url);
    login.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(login);
  }

  if (pathname.startsWith("/api/") && ["POST", "PUT", "PATCH", "DELETE"].includes(request.method) && !pathname.startsWith("/api/webhooks/") && !hasSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  const response = NextResponse.next();
  if (token && sessionExpiry && sessionExpiry - Date.now() < 7 * 86400000) {
    const now = Date.now();
    const payload = btoa(JSON.stringify({ iat: now, exp: now + 30 * 86400000 })).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
    const secret = process.env.SESSION_SECRET || process.env.NEXTAUTH_SECRET!;
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const rawSignature = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload)));
    const signature = btoa(String.fromCharCode(...rawSignature)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
    response.cookies.set(SESSION_COOKIE, `${payload}.${signature}`, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 30 * 86400 });
  }
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };

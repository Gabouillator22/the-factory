import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "factory_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

function sessionSecret() {
  return process.env.SESSION_SECRET || process.env.NEXTAUTH_SECRET || "";
}

export function hasAuthConfiguration() {
  return Boolean((process.env.ADMIN_PASSWORD_HASH || "").trim() && sessionSecret());
}

export function createSessionToken(now = Date.now()) {
  const secret = sessionSecret();
  if (!secret) throw new Error("SESSION_SECRET is not configured");
  const payload = Buffer.from(JSON.stringify({ iat: now, exp: now + SESSION_TTL_SECONDS * 1000 })).toString("base64url");
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifySessionToken(token: string, now = Date.now()) {
  const secret = sessionSecret();
  const [payload, signature, extra] = token.split(".");
  if (!secret || !payload || !signature || extra) return false;
  try {
    const expected = createHmac("sha256", secret).update(payload).digest();
    const received = Buffer.from(signature, "base64url");
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) return false;
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: number; iat?: number };
    return Number.isFinite(claims.exp) && Number(claims.exp) > now && Number(claims.iat) <= now + 60_000;
  } catch {
    return false;
  }
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const requestOrigin = new URL(origin).origin;
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const host = forwardedHost || request.headers.get("host");
    const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const protocol = forwardedProto || new URL(request.url).protocol.replace(":", "");
    return requestOrigin === `${protocol}://${host}`;
  } catch {
    return false;
  }
}

/** Opt-out for a private instance: AUTH_DISABLED=true removes the login. Everyone who knows the address can then use the app. */
export const authDisabled = () => process.env.AUTH_DISABLED === "true";

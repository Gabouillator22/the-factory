import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getPrisma } from "./prisma";

const STORE_KEY = "google_calendar_oauth";
const STATE_COOKIE = "factory_google_oauth_state";
const secret = () => process.env.NEXTAUTH_SECRET || process.env.CRON_SECRET || "";
const encryptionKey = () => createHash("sha256").update(secret()).digest();
const encode = (value: Buffer) => value.toString("base64url");
const decode = (value: string) => Buffer.from(value, "base64url");

export function encryptGoogleTokens(value: unknown) {
  if (!secret()) throw new Error("NEXTAUTH_SECRET is required to store Google credentials safely.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return { version: 1, iv: encode(iv), tag: encode(cipher.getAuthTag()), data: encode(data) };
}
function decryptGoogleTokens(value: any) {
  if (!value || value.version !== 1 || !secret()) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), decode(value.iv));
    decipher.setAuthTag(decode(value.tag));
    return JSON.parse(Buffer.concat([decipher.update(decode(value.data)), decipher.final()]).toString("utf8"));
  } catch { return null; }
}

export function googleCalendarConfig(redirectUri?: string) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("Google Calendar OAuth is not configured. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to the app environment.");
  return { clientId, clientSecret, redirectUri: process.env.GOOGLE_CALENDAR_REDIRECT_URI || redirectUri || "" };
}
export function createOAuthState() {
  const nonce = encode(randomBytes(24));
  const signature = createHmac("sha256", secret()).update(nonce).digest("base64url");
  return `${nonce}.${signature}`;
}
export function validOAuthState(value: string, cookie: string) {
  if (!secret() || !value || value !== cookie) return false;
  const [nonce, signature] = value.split(".");
  if (!nonce || !signature) return false;
  const expected = createHmac("sha256", secret()).update(nonce).digest();
  try { return timingSafeEqual(expected, decode(signature)); } catch { return false; }
}
export { STATE_COOKIE, STORE_KEY };

async function getStoredTokens() {
  const row = await getPrisma().setting.findUnique({ where: { key: STORE_KEY } });
  return decryptGoogleTokens(row?.value);
}
async function saveTokens(tokens: any) {
  const value = encryptGoogleTokens(tokens);
  await getPrisma().setting.upsert({ where: { key: STORE_KEY }, create: { key: STORE_KEY, value }, update: { value } });
}
export async function googleCalendarConnected() {
  return Boolean(await getStoredTokens());
}
export async function getGoogleAccessToken() {
  const stored = await getStoredTokens();
  if (!stored?.refresh_token) throw new Error("Google Calendar is not connected.");
  if (stored.access_token && Number(stored.expires_at) > Date.now() + 60_000) return stored.access_token as string;
  const { clientId, clientSecret } = googleCalendarConfig();
  const response = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: stored.refresh_token, grant_type: "refresh_token" }), cache: "no-store", signal: AbortSignal.timeout(15000) });
  const body = await response.json();
  if (!response.ok || !body.access_token) throw new Error("Google Calendar token refresh failed. Reconnect the account in Settings.");
  await saveTokens({ ...stored, ...body, refresh_token: body.refresh_token || stored.refresh_token, expires_at: Date.now() + Number(body.expires_in || 3600) * 1000 });
  return body.access_token as string;
}
export async function googleCalendarFetch(path: string, init: RequestInit = {}) {
  const token = await getGoogleAccessToken();
  const response = await fetch(`https://www.googleapis.com/calendar/v3/${path}`, { ...init, headers: { authorization: `Bearer ${token}`, ...(init.body ? { "content-type": "application/json" } : {}), ...init.headers }, cache: "no-store", signal: init.signal || AbortSignal.timeout(15000) });
  const body = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new Error(`Google Calendar request failed (${response.status}).`);
  return body;
}

import { NextRequest, NextResponse } from "next/server";
import { googleCalendarConfig, encryptGoogleTokens, STATE_COOKIE, STORE_KEY, validOAuthState } from "../../../../../lib/google-calendar";
import { getPrisma } from "../../../../../lib/prisma";

export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  const url = new URL("/settings", request.url);
  const state = request.nextUrl.searchParams.get("state") || "";
  if (!validOAuthState(state, request.cookies.get(STATE_COOKIE)?.value || "")) { url.searchParams.set("calendar", "state-error"); return NextResponse.redirect(url); }
  const code = request.nextUrl.searchParams.get("code");
  if (!code || request.nextUrl.searchParams.get("error")) { url.searchParams.set("calendar", "denied"); return NextResponse.redirect(url); }
  try {
    const callback = new URL("/api/integrations/google-calendar/callback", request.url).toString();
    const { clientId, clientSecret, redirectUri } = googleCalendarConfig(callback);
    const response = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: "authorization_code" }), cache: "no-store", signal: AbortSignal.timeout(15000) });
    const tokens = await response.json();
    if (!response.ok || !tokens.access_token || !tokens.refresh_token) throw new Error("Google did not return an offline refresh token. Disconnect and reconnect, then approve Calendar access.");
    const value = encryptGoogleTokens({ ...tokens, expires_at: Date.now() + Number(tokens.expires_in || 3600) * 1000 });
    await getPrisma().setting.upsert({ where: { key: STORE_KEY }, create: { key: STORE_KEY, value }, update: { value } });
    url.searchParams.set("calendar", "connected");
  } catch {
    url.searchParams.set("calendar", "connection-error");
  }
  const result = NextResponse.redirect(url);
  result.cookies.delete(STATE_COOKIE);
  return result;
}

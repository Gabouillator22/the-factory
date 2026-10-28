import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "../../../../../lib/prisma";

export async function GET(request: NextRequest) {
  const state = request.nextUrl.searchParams.get("state");
  const expected = request.cookies.get("factory_ig_oauth_state")?.value;
  const clear = (url: URL) => { const response = NextResponse.redirect(url); response.cookies.set("factory_ig_oauth_state", "", { path: "/api/integrations/instagram/callback", maxAge: 0 }); return response; };
  if (!state || !expected || state !== expected) return clear(new URL("/automation/channels?error=invalid_oauth_state", request.url));
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return clear(new URL("/automation/channels?error=missing_code", request.url));
  const appId = process.env.META_APP_ID; const appSecret = process.env.META_APP_SECRET;
  if (!appId || !appSecret) return clear(new URL("/automation/channels?error=meta_credentials_missing", request.url));
  const redirect = process.env.META_IG_REDIRECT_URI || `${process.env.NEXTAUTH_URL || "http://localhost:3001"}/api/integrations/instagram/callback`;
  try {
    const form = new URLSearchParams({ client_id: appId, client_secret: appSecret, grant_type: "authorization_code", redirect_uri: redirect, code });
    const token = await fetch("https://api.instagram.com/oauth/access_token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: form, cache: "no-store" }).then((response) => response.json());
    if (!token.access_token) throw new Error("Instagram token exchange failed");
    const long = await fetch(`https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=${encodeURIComponent(appSecret)}&access_token=${encodeURIComponent(token.access_token)}`, { cache: "no-store" }).then((response) => response.json());
    const accessToken = long.access_token || token.access_token;
    const expiresAt = new Date(Date.now() + Number(long.expires_in || token.expires_in || 5_184_000) * 1000).toISOString();
    await getPrisma().setting.upsert({ where: { key: "instagram_token" }, create: { key: "instagram_token", value: { accessToken, expiresAt, igUserId: token.user_id } }, update: { value: { accessToken, expiresAt, igUserId: token.user_id } } });
    return clear(new URL("/automation/channels?connected=1", request.url));
  } catch (error) {
    console.error("Instagram OAuth exchange failed", error instanceof Error ? error.message : "unknown error");
    return clear(new URL("/automation/channels?error=exchange_failed", request.url));
  }
}

import { NextResponse } from "next/server";
import { createOAuthState, googleCalendarConfig, STATE_COOKIE } from "../../../../../lib/google-calendar";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const callback = new URL("/api/integrations/google-calendar/callback", request.url).toString();
    const { clientId, redirectUri } = googleCalendarConfig(callback);
    const state = createOAuthState();
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.search = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri, response_type: "code", access_type: "offline", prompt: "consent", include_granted_scopes: "true", scope: ["openid", "email", "https://www.googleapis.com/auth/calendar.events", "https://www.googleapis.com/auth/calendar.calendarlist.readonly"].join(" "), state }).toString();
    const response = NextResponse.redirect(url);
    response.cookies.set(STATE_COOKIE, state, { httpOnly: true, secure: new URL(request.url).protocol === "https:", sameSite: "lax", path: "/api/integrations/google-calendar", maxAge: 600 });
    return response;
  } catch (error) {
    const url = new URL("/settings", request.url); url.searchParams.set("calendar", "setup-required");
    const response = NextResponse.redirect(url);
    response.headers.set("x-calendar-setup", error instanceof Error ? error.message : "OAuth setup required");
    return response;
  }
}

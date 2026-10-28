import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";
import { authorizeCron } from "../../../../lib/cron";

export async function GET(request: Request) {
  if (!authorizeCron(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const prisma = getPrisma();
  const setting = await prisma.setting.findUnique({ where: { key: "instagram_token" } });
  const data = setting?.value as any;
  if (!data?.accessToken || !data?.expiresAt) return NextResponse.json({ skipped: true, reason: "Instagram is not connected" });
  const expiresAt = new Date(data.expiresAt).getTime();
  if (!Number.isFinite(expiresAt) || expiresAt - Date.now() > 10 * 24 * 60 * 60 * 1000) return NextResponse.json({ skipped: true, reason: "Token does not need refresh yet" });
  const url = new URL("https://graph.instagram.com/refresh_access_token");
  url.searchParams.set("grant_type", "ig_refresh_token"); url.searchParams.set("access_token", data.accessToken);
  const result = await fetch(url, { cache: "no-store" }).then((response) => response.json());
  if (result.error || !result.access_token) return NextResponse.json({ error: result.error?.message || "Instagram token refresh failed" }, { status: 502 });
  const next = { ...data, accessToken: result.access_token, expiresAt: new Date(Date.now() + Number(result.expires_in || 5184000) * 1000).toISOString(), refreshedAt: new Date().toISOString() };
  await prisma.setting.update({ where: { key: "instagram_token" }, data: { value: next } });
  return NextResponse.json({ refreshed: true, expiresAt: next.expiresAt });
}

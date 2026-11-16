import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../lib/prisma";
export const dynamic = "force-dynamic";
export async function GET() {
  const p = getPrisma();
  const setting = await p.setting.findUnique({
    where: { key: "instagram_token" },
  });
  const token = setting?.value as any;
  if (!token?.accessToken || !token?.igUserId)
    return NextResponse.json(
      { error: "Instagram is not connected" },
      { status: 400 },
    );
  const fields = "followers_count,reach,profile_views,impressions";
  const response = await fetch(
    `https://graph.instagram.com/v22.0/${token.igUserId}?fields=id,username,${fields}&access_token=${encodeURIComponent(token.accessToken)}`,
  ).then((x) => x.json());
  if (response.error)
    return NextResponse.json(
      { error: response.error.message },
      { status: 502 },
    );
  const existing = await p.channel.findFirst({
    where: { platform: "instagram" },
  });
  const channel = existing
    ? await p.channel.update({
        where: { id: existing.id },
        data: {
          accountName: response.username,
          followers: response.followers_count,
          totalPosts: response.impressions,
        },
      })
    : await p.channel.create({
        data: {
          platform: "instagram",
          accountName: response.username,
          followers: response.followers_count,
          totalPosts: response.impressions,
        },
      });
  await p.setting.upsert({
    where: { key: "instagram_metrics" },
    create: {
      key: "instagram_metrics",
      value: { ...response, syncedAt: new Date().toISOString() },
    },
    update: { value: { ...response, syncedAt: new Date().toISOString() } },
  });
  return NextResponse.json({ channel, metrics: response });
}

import { NextResponse } from "next/server";
import bible from "../../../../../migration/data/lifesium-bible.json";
import { getPrisma } from "../../../../../lib/prisma";
import { dayKey, invalidateDailyBundle } from "../../../../../lib/lifesium/day-service";

export const dynamic = "force-dynamic";
export async function PUT(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some((key) => !["programLength", "directions", "wakeTime"].includes(key))) return NextResponse.json({ error: "Invalid setup fields." }, { status: 400 });
  const prisma = getPrisma();
  if (body.programLength !== undefined) {
    if (![45, 90, 180].includes(body.programLength)) return NextResponse.json({ error: "Choose the current season, 90 days, or 180 days." }, { status: 400 });
    const today = dayKey();
    const season = bible.seasons.find((item) => item.start <= today && today <= item.end) || bible.seasons[0];
    const seasonMode = body.programLength === 45;
    const tomorrow = new Date(`${today}T00:00:00+07:00`); tomorrow.setDate(tomorrow.getDate() + 1);
    const startDay = seasonMode ? season.start : new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(tomorrow);
    const lengthDays = seasonMode ? Math.floor((Date.parse(`${season.end}T00:00:00Z`) - Date.parse(`${season.start}T00:00:00Z`)) / 86400000) + 1 : body.programLength;
    await prisma.lifeProgram.updateMany({ where: { status: "active" }, data: { status: "done" } });
    await prisma.lifeProgram.create({ data: { id: `program-${crypto.randomUUID()}`, startDay: new Date(`${startDay}T00:00:00.000Z`), lengthDays, status: "active" } });
  }
  if (body.directions !== undefined) {
    if (!Array.isArray(body.directions) || body.directions.length !== bible.campaigns.length || body.directions.some((item: any) => !item || Object.keys(item).some((key) => !["campaignKey", "line"].includes(key)) || !bible.campaigns.some((campaign) => campaign.key === item.campaignKey) || typeof item.line !== "string" || item.line.length > 140)) return NextResponse.json({ error: "Add one short direction for each campaign." }, { status: 400 });
    await prisma.$transaction(body.directions.map((item: { campaignKey: string; line: string }) => prisma.lifeDirection.upsert({ where: { campaignKey: item.campaignKey }, create: { campaignKey: item.campaignKey, line: item.line.trim() }, update: { line: item.line.trim() } })));
  }
  if (body.wakeTime !== undefined) {
    if (typeof body.wakeTime !== "string" || !/^([0-1]\d|2[0-3]):[0-5]\d$/.test(body.wakeTime)) return NextResponse.json({ error: "Choose a valid wake time." }, { status: 400 });
    await prisma.setting.upsert({ where: { key: "lifesium_wake_time" }, create: { key: "lifesium_wake_time", value: body.wakeTime }, update: { value: body.wakeTime } });
  }
  await prisma.setting.upsert({ where: { key: "lifesium_daily_setup_complete" }, create: { key: "lifesium_daily_setup_complete", value: "true" }, update: { value: "true" } });
  invalidateDailyBundle();
  return NextResponse.json({ saved: true });
}

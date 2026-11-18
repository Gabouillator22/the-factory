import { NextResponse } from "next/server";
import bible from "../../../../migration/data/lifesium-bible.json";
import { cronError } from "../../../../lib/cron";
import { getPrisma } from "../../../../lib/prisma";
import { dayKey } from "../../../../lib/lifesium/day-service";

export const dynamic = "force-dynamic";
const localTime = () => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
export async function GET(request: Request) {
  const denied = await cronError(request); if (denied) return denied;
  const prisma = getPrisma(), day = dayKey(), time = localTime();
  const wake = await prisma.setting.findUnique({ where: { key: "lifesium_wake_time" } });
  const wakeTime = typeof wake?.value === "string" ? wake.value : (bible.reminders[0] as any).at;
  const reminders: { kind: string; title: string; message: string; url: string }[] = [];
  if (time === wakeTime) reminders.push({ kind: "daily_wake", title: "Morning is open", message: "Morning is open. Your steps are ready.", url: "/today?sheet=morning" });
  if (time === "20:30") reminders.push({ kind: "plan_tomorrow", title: "Plan tomorrow's five", message: "Choose tomorrow's five actions.", url: "/today?sheet=five&tab=tomorrow" });
  if (time === "18:00") {
    const actions = await prisma.lifeDayAction.findMany({ where: { day: new Date(`${day}T00:00:00.000Z`) }, select: { doneAt: true } });
    const remaining = actions.length - actions.filter((item) => item.doneAt).length;
    if (remaining > 0) reminders.push({ kind: "five_left", title: "Today's five", message: `${remaining} of ${actions.length} left.`, url: "/today?sheet=five" });
  }
  const sent: string[] = [];
  for (const item of reminders) {
    try {
      await prisma.$transaction(async (tx) => {
        await tx.setting.create({ data: { key: `lifesium_day_reminder:${day}:${item.kind}`, value: true } });
        await tx.notification.create({ data: { id: crypto.randomUUID(), kind: item.kind, payload: { title: item.title, message: item.message, url: item.url } } });
      });
      sent.push(item.kind);
    } catch (error: any) { if (error?.code !== "P2002") throw error; }
  }
  return NextResponse.json({ sent, localTime: time, wakeTime });
}

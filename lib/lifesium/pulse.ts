import { getPrisma } from "../prisma";
import { expireMissions, proposeMission } from "./missions";
import { publishDueChatter } from "./chatter";
import { timezone } from "./clock";

function slotKey(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone(), year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value || "00";
  const minute = Number(part("minute")) < 30 ? "00" : "30";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${minute}`;
}

export async function runLifesiumPulse(now = new Date()) {
  const prisma = getPrisma();
  const slot = slotKey(now);
  try { await prisma.lifePulseRun.create({ data: { slot } }); }
  catch (error: any) { if (error?.code === "P2002") return { skipped: true, slot }; throw error; }
  const published = await publishDueChatter();
  const expired = await expireMissions();
  const dueAt = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  const task = await prisma.bizTask.findFirst({ where: { dueDate: { gte: now, lte: dueAt }, status: "a_faire", NOT: { description: { startsWith: "[Lifesium pulse]" } } }, orderBy: [{ priority: "desc" }, { dueDate: "asc" }] });
  let missionId: string | null = null;
  if (task) {
    const existing = await prisma.lifeMission.findFirst({ where: { entityLink: `pulse-task:${task.id}`, status: { in: ["proposed", "active", "completed"] } }, select: { id: true } });
    if (!existing) {
      const mission = await proposeMission({ giverKey: "operator", domain: "business", type: "deadline", entityLink: `pulse-task:${task.id}`, title: "Deadline incoming", brief: `Business task due soon: ${task.title}. Take the next concrete step and keep proof.`, proof: "data", xp: 35, points: 18, expiresAt: task.dueDate || dueAt });
      missionId = mission.id;
    }
  }
  return { skipped: false, slot, publishedChatter: published, expiredMissions: expired, missionId };
}

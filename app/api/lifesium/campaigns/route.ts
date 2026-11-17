import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";

export const dynamic = "force-dynamic";

type Row = { key: string; name: string; type: string; goal: string | null; deadline: Date | null; deadline_confirm: boolean };

// The five Game Bible campaigns with their real state. Progress is only reported when a real measurement exists.
export async function GET() {
  const prisma = getPrisma();
  try {
    const rows = await prisma.$queryRaw<Row[]>`SELECT key, name, type, goal, deadline, deadline_confirm FROM life_campaigns`;
    const order = ["empire", "icon", "olympian", "mercenary", "iron_discipline"];
    const [habits, logs] = await Promise.all([
      prisma.lifeHabit.count({ where: { active: true } }),
      prisma.lifeHabitLog.count({ where: { day: new Date(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date())) } }),
    ]);
    return NextResponse.json(order.map((key) => rows.find((row) => row.key === key)).filter(Boolean).map((row) => {
      const campaign = row as Row;
      const iron = campaign.key === "iron_discipline";
      return { key: campaign.key, name: campaign.name, type: campaign.type, goal: campaign.goal, deadline: campaign.deadline, deadlineConfirm: campaign.deadline_confirm, progress: iron ? logs : null, target: iron ? habits : null };
    }));
  } catch {
    return NextResponse.json([], { status: 200 });
  }
}

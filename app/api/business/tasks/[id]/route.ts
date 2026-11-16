import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../lib/prisma";

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const body = await request.json();
  const p = getPrisma() as any;
  const data: any = {};
  if (body.status) { data.status = body.status; data.completedAt = body.status === "fait" ? new Date() : null; }
  if (body.priority) data.priority = body.priority;
  if (body.title) data.title = body.title;
  try {
    const task = await p.bizTask.update({ where: { id: params.id }, data });
    if (task.status === "bloque") await p.bizAlert.create({ data: { type: "tache_bloquee", severity: "attention", title: `Blocked task: ${task.title}`, description: "This task needs attention.", entityLink: `biz_tasks:${task.id}` } });
    return NextResponse.json(task);
  } catch { return NextResponse.json({ error: "Could not update task" }, { status: 400 }); }
}

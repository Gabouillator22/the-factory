import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../lib/prisma";

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  const p = getPrisma() as any;
  const data: any = {};
  const statuses = ["a_faire", "en_cours", "bloque", "fait", "annule"];
  const priorities = ["basse", "normale", "haute", "urgente"];
  if (body.status && !statuses.includes(body.status)) return NextResponse.json({ error: "Invalid task status." }, { status: 400 });
  if (body.priority && !priorities.includes(body.priority)) return NextResponse.json({ error: "Invalid task priority." }, { status: 400 });
  if (body.title !== undefined && (typeof body.title !== "string" || !body.title.trim() || body.title.length > 200)) return NextResponse.json({ error: "Enter a task title up to 200 characters." }, { status: 400 });
  if (body.status) { data.status = body.status; data.completedAt = body.status === "fait" ? new Date() : null; }
  if (body.priority) data.priority = body.priority;
  if (body.title !== undefined) data.title = body.title.trim();
  if (!Object.keys(data).length) return NextResponse.json({ error: "No task changes provided." }, { status: 400 });
  try {
    const task = await p.bizTask.update({ where: { id: params.id }, data });
    if (task.status === "bloque" && body.status === "bloque") {
      const entityLink = `biz_tasks:${task.id}`;
      if (!await p.bizAlert.findFirst({ where: { entityLink, resolved: false } })) await p.bizAlert.create({ data: { type: "tache_bloquee", severity: "attention", title: `Blocked task: ${task.title}`, description: "This task needs attention.", entityLink } });
    }
    return NextResponse.json(task);
  } catch { return NextResponse.json({ error: "Could not update task" }, { status: 400 }); }
}

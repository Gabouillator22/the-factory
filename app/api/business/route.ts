import { NextResponse } from "next/server";
import { getPrisma } from "../../../lib/prisma";
import { googleCalendarConnected, googleCalendarFetch } from "../../../lib/google-calendar";

const prisma = () => getPrisma() as any;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const entity = url.searchParams.get("entity") || "dashboard";
  const p = prisma();
  try {
    if (entity === "clients") return NextResponse.json(await p.bizClient.findMany({ orderBy: { updatedAt: "desc" }, include: { projects: true, payments: true } }));
    if (entity === "projects") return NextResponse.json(await p.bizProject.findMany({ orderBy: { updatedAt: "desc" }, include: { client: true, tasks: true } }));
    if (entity === "tasks") return NextResponse.json(await p.bizTask.findMany({ orderBy: [{ status: "asc" }, { dueDate: "asc" }], include: { client: true, project: true } }));
    if (entity === "alerts") return NextResponse.json(await p.bizAlert.findMany({ where: { resolved: false }, orderBy: { createdAt: "desc" }, take: 50 }));
    if (entity === "agenda") return NextResponse.json(await p.bizCalendarEvent.findMany({ where: { start: { gte: new Date() } }, orderBy: { start: "asc" }, take: 100, include: { client: true } }));
    if (entity === "pilotage") {
      const [clients, projects, tasks, payments] = await Promise.all([
        p.bizClient.findMany({ where: { status: "actif" } }),
        p.bizProject.findMany({ orderBy: { updatedAt: "desc" }, take: 20, include: { tasks: true, client: true } }),
        p.bizTask.findMany({ select: { status: true, completedAt: true, createdAt: true } }),
        p.bizPayment.findMany({ orderBy: { dueDate: "desc" }, take: 100, include: { client: true } }),
      ]);
      return NextResponse.json({ mrrCents: clients.reduce((sum: number, c: any) => sum + c.mrrCents, 0), activeClients: clients.length, projects, payments, taskStats: { total: tasks.length, done: tasks.filter((task: any) => task.status === "fait").length } });
    }
    const now = new Date();
    const overduePayments = await p.bizPayment.findMany({ where: { status: "attendu", dueDate: { lt: now } }, take: 100 });
    for (const payment of overduePayments) {
      const entityLink = `biz_payments:${payment.id}:${now.toISOString().slice(0, 10)}`;
      const exists = await p.bizAlert.findFirst({ where: { entityLink } });
      if (!exists) await p.bizAlert.create({ data: { type: "paiement_retard", severity: "critique", title: "Overdue payment", description: payment.description, entityLink } });
    }
    const [activeClients, overdueTasks, alerts, todayTasks, events, latestAlerts] = await Promise.all([
      p.bizClient.findMany({ where: { status: "actif" } }),
      p.bizTask.findMany({ where: { dueDate: { lt: now }, status: { notIn: ["fait", "annule"] } }, orderBy: { dueDate: "asc" }, take: 20 }),
      p.bizAlert.count({ where: { resolved: false } }),
      p.bizTask.findMany({ where: { OR: [{ dueDate: { gte: new Date(new Date().setHours(0,0,0,0)), lt: new Date(new Date().setHours(23,59,59,999)) } }, { dueDate: null, priority: { in: ["haute", "urgente"] } }], status: { notIn: ["fait", "annule"] } }, orderBy: { dueDate: "asc" }, include: { client: true, project: true } }),
      p.bizCalendarEvent.findMany({ where: { start: { gte: new Date(new Date().setHours(0,0,0,0)), lt: new Date(new Date().setHours(23,59,59,999)) } }, orderBy: { start: "asc" }, include: { client: true } }),
      p.bizAlert.findMany({ where: { resolved: false }, orderBy: { createdAt: "desc" }, take: 5 }),
    ]);
    return NextResponse.json({ kpis: { mrrCents: activeClients.reduce((sum: number, c: any) => sum + c.mrrCents, 0), activeClients: activeClients.length, overdueTasks: overdueTasks.length, alerts }, tasks: todayTasks, events, latestAlerts });
  } catch (error) {
    console.error("[business] load failed", error);
    return NextResponse.json({ error: "Business OS tables are not ready. Run node migration/add-business-os.js." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  const p = prisma();
  try {
    if (body.entity === "client") return NextResponse.json(await p.bizClient.create({ data: { name: body.name, status: body.status || "prospect", mrrCents: Number(body.mrrCents || 0), startDate: body.startDate ? new Date(body.startDate) : new Date(), notes: body.notes || null } }));
    if (body.entity === "project") return NextResponse.json(await p.bizProject.create({ data: { name: body.name, clientId: body.clientId || null, status: body.status || "idee", startDate: body.startDate ? new Date(body.startDate) : new Date(), dueDate: body.dueDate ? new Date(body.dueDate) : null } }));
    if (body.entity === "task") {
      const title = typeof body.title === "string" ? body.title.trim().slice(0, 200) : "";
      const priorities = ["basse", "normale", "haute", "urgente"];
      const dueDate = body.dueDate ? new Date(body.dueDate) : null;
      if (!title || (body.priority && !priorities.includes(body.priority)) || (dueDate && !Number.isFinite(+dueDate))) return NextResponse.json({ error: "Enter a task title, valid priority and due date." }, { status: 400 });
      const project = body.projectId ? await p.bizProject.findUnique({ where: { id: body.projectId }, select: { id: true, clientId: true } }) : null;
      const client = body.clientId ? await p.bizClient.findUnique({ where: { id: body.clientId }, select: { id: true } }) : null;
      if ((body.projectId && !project) || (body.clientId && !client)) return NextResponse.json({ error: "That project or client could not be found." }, { status: 400 });
      if (project?.clientId && body.clientId && project.clientId !== body.clientId) return NextResponse.json({ error: "Choose the client attached to that project." }, { status: 400 });
      return NextResponse.json(await p.bizTask.create({ data: { title, description: typeof body.description === "string" ? body.description.trim().slice(0, 2000) || null : null, clientId: body.clientId || project?.clientId || null, projectId: project?.id || null, status: "a_faire", priority: body.priority || "normale", source: "manuel", dueDate, completedAt: null }, include: { client: true, project: true } }), { status: 201 });
    }
    if (body.entity === "event") {
      const title = String(body.title || "").trim().slice(0, 200); const start = new Date(body.start); const end = body.end ? new Date(body.end) : null;
      if (!title || !Number.isFinite(+start) || (end && (!Number.isFinite(+end) || end <= start || +end - +start > 24 * 3600000))) return NextResponse.json({ error: "Enter a title and valid event time." }, { status: 400 });
      if (await googleCalendarConnected()) {
        const selection = await p.setting.findUnique({ where: { key: "google_calendar_selection" } }); const calendar = typeof selection?.value === "string" ? selection.value : "primary";
        const event = await googleCalendarFetch(`calendars/${encodeURIComponent(calendar)}/events?sendUpdates=none`, { method: "POST", body: JSON.stringify({ summary: title, start: { dateTime: start.toISOString(), timeZone: "Asia/Bangkok" }, end: { dateTime: (end || new Date(+start + 3600000)).toISOString(), timeZone: "Asia/Bangkok" }, extendedProperties: { private: { factoryTaskId: body.taskId || "", factoryClientId: body.clientId || "" } } }) });
        return NextResponse.json(await p.bizCalendarEvent.create({ data: { title, start, end: end || new Date(+start + 3600000), source: "google", externalId: event.id, clientId: body.clientId || null, taskId: body.taskId || null } }), { status: 201 });
      }
      return NextResponse.json(await p.bizCalendarEvent.create({ data: { title, start, end, source: "manuel", clientId: body.clientId || null, taskId: body.taskId || null } }), { status: 201 });
    }
    return NextResponse.json({ error: "Unknown entity" }, { status: 400 });
  } catch (error) {
    console.error("[business] create failed", error);
    return NextResponse.json({ error: "Could not create record" }, { status: 400 });
  }
}

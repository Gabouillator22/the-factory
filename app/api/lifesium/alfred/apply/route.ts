import { NextResponse } from "next/server";
import { getPrisma } from "../../../../../lib/prisma";
import { proposeMission } from "../../../../../lib/lifesium/missions";
import { googleCalendarConnected, googleCalendarFetch } from "../../../../../lib/google-calendar";

const validDate = (value: unknown) => typeof value === "string" && Number.isFinite(Date.parse(value));
const statusValues = new Set(["a_faire", "en_cours", "bloque", "fait", "annule"]);
const priorityValues = new Set(["basse", "normale", "haute", "urgente"]);

export async function POST(request: Request) {
  const action = await request.json(); const prisma = getPrisma();
  try {
    if (action.type === "create_task") {
      const title = typeof action.title === "string" ? action.title.trim().slice(0, 200) : "";
      if (!title) return NextResponse.json({ error: "Task title is required." }, { status: 400 });
      const dueDate = action.dueDate && validDate(action.dueDate) ? new Date(action.dueDate) : null;
      const priority = priorityValues.has(action.priority) ? action.priority : "normale";
      const task = await prisma.bizTask.create({ data: { title, description: typeof action.description === "string" ? action.description.slice(0, 1000) : null, dueDate, priority: priority as any, source: "agent", status: "a_faire" } });
      return NextResponse.json({ applied: true, task });
    }
    if (action.type === "update_task") {
      if (typeof action.taskId !== "string") return NextResponse.json({ error: "Choose a task." }, { status: 400 });
      const data: any = {};
      if (typeof action.title === "string" && action.title.trim()) data.title = action.title.trim().slice(0, 200);
      if (typeof action.description === "string") data.description = action.description.slice(0, 1000);
      if (action.dueDate === null) data.dueDate = null; else if (action.dueDate !== undefined && validDate(action.dueDate)) data.dueDate = new Date(action.dueDate);
      if (priorityValues.has(action.priority)) data.priority = action.priority;
      if (statusValues.has(action.status)) { data.status = action.status; data.completedAt = action.status === "fait" ? new Date() : null; }
      if (!Object.keys(data).length) return NextResponse.json({ error: "No valid task changes were proposed." }, { status: 400 });
      return NextResponse.json({ applied: true, task: await prisma.bizTask.update({ where: { id: action.taskId }, data }) });
    }
    if (action.type === "create_mission") {
      const title = typeof action.title === "string" ? action.title.trim().slice(0, 120) : "";
      const brief = typeof action.description === "string" ? action.description.trim().slice(0, 500) : "";
      const giverKey = typeof action.giverKey === "string" ? action.giverKey : "";
      const domain = typeof action.domain === "string" ? action.domain : "";
      if (!title || !brief || !/^[a-z0-9_-]{2,40}$/i.test(domain)) return NextResponse.json({ error: "Mission needs a title, brief and valid domain." }, { status: 400 });
      const mission = await proposeMission({ title, brief, giverKey, domain, type: "personal", proof: typeof action.proof === "string" ? action.proof.slice(0, 80) : "note", xp: Math.max(10, Math.min(150, Math.round(Number(action.xp) || 40))), points: Math.max(0, Math.min(75, Math.round(Number(action.points) || 20))) });
      return NextResponse.json({ applied: true, mission });
    }
    if (action.type === "update_goal") {
      const metric = typeof action.metric === "string" ? action.metric : ""; const target = Number(action.target);
      if (!metric || !Number.isFinite(target) || target <= 0 || target > 1_000_000_000) return NextResponse.json({ error: "Choose a valid goal and target." }, { status: 400 });
      const goal = await prisma.lifeGoal.findFirst({ where: { metric, status: "active" } });
      if (!goal) return NextResponse.json({ error: "That active goal does not exist." }, { status: 404 });
      const direction = ["above", "below"].includes(action.direction) ? action.direction : goal.direction;
      return NextResponse.json({ applied: true, goal: await prisma.lifeGoal.update({ where: { id: goal.id }, data: { target, direction } }) });
    }
    if (action.type === "create_calendar_event") {
      const title = typeof action.title === "string" ? action.title.trim().slice(0, 200) : "";
      const start = Date.parse(action.start), end = Date.parse(action.end);
      if (!title || !Number.isFinite(start) || !Number.isFinite(end) || end <= start || end - start > 24 * 3600000 || !/([zZ]|[+-]\d{2}:\d{2})$/.test(action.start) || !/([zZ]|[+-]\d{2}:\d{2})$/.test(action.end)) return NextResponse.json({ error: "Calendar actions require a title and timezone-qualified start/end under 24 hours." }, { status: 400 });
      const selection = await prisma.setting.findUnique({ where: { key: "google_calendar_selection" } }); const calendar = typeof selection?.value === "string" ? selection.value : "primary";
      if (await googleCalendarConnected()) {
        const remote = await googleCalendarFetch(`calendars/${encodeURIComponent(calendar)}/events?sendUpdates=none`, { method: "POST", body: JSON.stringify({ summary: title, start: { dateTime: new Date(start).toISOString(), timeZone: "Asia/Bangkok" }, end: { dateTime: new Date(end).toISOString(), timeZone: "Asia/Bangkok" } }) });
        const event = await prisma.bizCalendarEvent.create({ data: { title, start: new Date(start), end: new Date(end), source: "google", externalId: remote.id } });
        return NextResponse.json({ applied: true, event, syncedToGoogle: true });
      }
      const event = await prisma.bizCalendarEvent.create({ data: { title, start: new Date(start), end: new Date(end), source: "manuel" } });
      return NextResponse.json({ applied: true, event, syncedToGoogle: false });
    }
    return NextResponse.json({ error: "Alfred cannot perform that action." }, { status: 400 });
  } catch (error) {
    console.error("[alfred-apply] Bounded action failed", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ error: "Could not apply that change." }, { status: 400 });
  }
}

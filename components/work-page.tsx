"use client";

import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import useSWR from "swr";
import Link from "next/link";
import { BriefcaseBusiness, CalendarDays, Check, Circle, Clock3, Plus, Search, Users, X } from "lucide-react";

type Task = { id: string; title: string; description?: string | null; status: string; priority: string; dueDate?: string | null; client?: { id: string; name: string } | null; project?: { id: string; name: string } | null };
type Project = { id: string; name: string; status: string; dueDate?: string | null; client?: { id: string; name: string } | null; tasks: Task[] };
type Client = { id: string; name: string; status: string; mrrCents: number; projects: Project[] };
const fetcher = async (url: string) => { const response = await fetch(url); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not load work."); return data; };
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const priorityLabel: Record<string, string> = { urgente: "Urgent", haute: "High", normale: "Normal", basse: "Low" };

export function WorkPage() {
  const { data: tasks, error: taskError, mutate: refreshTasks } = useSWR<Task[]>("/api/business?entity=tasks", fetcher);
  const { data: projects, mutate: refreshProjects } = useSWR<Project[]>("/api/business?entity=projects", fetcher);
  const { data: clients, mutate: refreshClients } = useSWR<Client[]>("/api/business?entity=clients", fetcher);
  const [view, setView] = useState<"tasks" | "projects" | "clients">("tasks");
  const [filter, setFilter] = useState("open");
  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState("normale");
  const [projectId, setProjectId] = useState("");
  const [clientId, setClientId] = useState("");
  const [recordName, setRecordName] = useState("");
  const [recordClientId, setRecordClientId] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const openTasks = (tasks || []).filter((task) => !["fait", "annule"].includes(task.status));
  const dueToday = openTasks.filter((task) => task.dueDate && new Date(task.dueDate).toDateString() === today.toDateString()).length;
  const overdue = openTasks.filter((task) => task.dueDate && new Date(task.dueDate) < today).length;
  const visibleTasks = useMemo(() => (tasks || []).filter((task) => {
    const matchesView = filter === "open" ? !["fait", "annule"].includes(task.status) : filter === "today" ? task.dueDate && new Date(task.dueDate).toDateString() === today.toDateString() : filter === "done" ? task.status === "fait" : true;
    const text = `${task.title} ${task.description || ""} ${task.project?.name || ""} ${task.client?.name || ""}`.toLowerCase();
    return matchesView && text.includes(query.toLowerCase());
  }), [tasks, filter, query]);

  async function createTask(event: FormEvent) {
    event.preventDefault(); if (!title.trim()) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/business", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ entity: "task", title: title.trim(), description: description.trim() || null, dueDate: dueDate || null, priority, projectId: projectId || null, clientId: clientId || null }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not add task.");
      setTitle(""); setDescription(""); setDueDate(""); setPriority("normale"); setProjectId(""); setClientId(""); setFormOpen(false); await refreshTasks(); setMessage("Task added to your work list.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not add task."); }
    finally { setBusy(false); }
  }

  async function updateTask(task: Task, patch: { status?: string; priority?: string }) {
    setBusy(true);
    try { const response = await fetch(`/api/business/tasks/${task.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(patch) }); if (!response.ok) throw new Error("Could not update task."); await refreshTasks(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not update task."); }
    finally { setBusy(false); }
  }

  async function createRecord(event: FormEvent) {
    event.preventDefault(); if (!recordName.trim()) return;
    setBusy(true); setMessage("");
    try {
      const entity = view === "projects" ? "project" : "client";
      const response = await fetch("/api/business", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(entity === "project" ? { entity, name: recordName.trim(), clientId: recordClientId || null } : { entity, name: recordName.trim() }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || `Could not add ${entity}.`);
      setRecordName(""); setRecordClientId(""); setFormOpen(false); await Promise.all([refreshProjects(), refreshClients()]); setMessage(`${entity === "project" ? "Project" : "Client"} added.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not add record."); }
    finally { setBusy(false); }
  }

  const selectClass = "work-select";
  return <main className="work-page">
    <header className="work-header">
      <div><p className="work-kicker"><BriefcaseBusiness size={15}/> YOUR OPERATIONS</p><h1>Work</h1><p className="work-subtitle">Keep the next move clear across your business, projects and clients.</p></div>
      <button className="work-primary" onClick={() => setFormOpen((open) => !open)}><Plus size={17}/>{view === "tasks" ? "Add task" : view === "projects" ? "Add project" : "Add client"}</button>
    </header>

    <section className="work-pulse" aria-label="Task overview">
      <div><span>OPEN</span><strong>{openTasks.length}</strong></div><div><span>DUE TODAY</span><strong>{dueToday}</strong></div><div className={overdue ? "is-overdue" : ""}><span>OVERDUE</span><strong>{overdue}</strong></div>
      <Link href="/agenda"><CalendarDays size={16}/> Calendar <span aria-hidden="true">↗</span></Link>
    </section>

    <nav className="work-tabs" aria-label="Work sections">
      {[ ["tasks", "To-do", Circle], ["projects", "Projects", BriefcaseBusiness], ["clients", "Clients", Users] ].map(([id, label, Icon]: any) => <button key={id} className={view === id ? "is-active" : ""} onClick={() => { setView(id); setFormOpen(false); }}><Icon size={16}/>{label}{id === "tasks" && <span>{openTasks.length}</span>}</button>)}
    </nav>

    {message && <div className="work-message" role="status">{message}<button onClick={() => setMessage("")} aria-label="Dismiss"><X size={15}/></button></div>}

    {view !== "tasks" && formOpen && <form className="work-form work-record-form" onSubmit={createRecord}>
      <div className="work-form-top"><div><p className="work-kicker">NEW {view === "projects" ? "PROJECT" : "CLIENT"}</p><h2>{view === "projects" ? "What are you building?" : "Who are you working with?"}</h2></div><button type="button" className="work-icon-button" onClick={() => setFormOpen(false)} aria-label="Close form"><X size={18}/></button></div>
      <div className="work-record-form-row"><label className="work-field"><span>{view === "projects" ? "Project name" : "Client name"}</span><input autoFocus required maxLength={160} value={recordName} onChange={(event) => setRecordName(event.target.value)} placeholder={view === "projects" ? "e.g. Website relaunch" : "e.g. Acme Studio"}/></label>{view === "projects" && <label className="work-field"><span>Client <small>OPTIONAL</small></span><select className={selectClass} value={recordClientId} onChange={(event) => setRecordClientId(event.target.value)}><option value="">Internal project</option>{(clients || []).map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>}</div>
      <div className="work-form-actions"><button type="button" className="work-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button type="submit" className="work-primary" disabled={busy || !recordName.trim()}><Plus size={16}/> Save {view === "projects" ? "project" : "client"}</button></div>
    </form>}

    {view === "tasks" && <>
      {formOpen && <form className="work-form" onSubmit={createTask}>
        <div className="work-form-top"><div><p className="work-kicker">NEW ACTION</p><h2>What needs to move?</h2></div><button type="button" className="work-icon-button" onClick={() => setFormOpen(false)} aria-label="Close task form"><X size={18}/></button></div>
        <label className="work-field"><span>Task</span><input autoFocus required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Send the proposal to Alex" /></label>
        <label className="work-field"><span>Notes <small>OPTIONAL</small></span><textarea rows={2} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="The outcome or next step" /></label>
        <div className="work-form-grid">
          <label className="work-field"><span>Due date</span><input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label>
          <label className="work-field"><span>Priority</span><select className={selectClass} value={priority} onChange={(event) => setPriority(event.target.value)}><option value="urgente">Urgent</option><option value="haute">High</option><option value="normale">Normal</option><option value="basse">Low</option></select></label>
          <label className="work-field"><span>Project</span><select className={selectClass} value={projectId} onChange={(event) => { const id = event.target.value; setProjectId(id); const project = (projects || []).find((item) => item.id === id); if (project?.client?.id) setClientId(project.client.id); }}><option value="">No project</option>{(projects || []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="work-field"><span>Client</span><select className={selectClass} value={clientId} onChange={(event) => { const id = event.target.value; setClientId(id); if (projectId && (projects || []).find((item) => item.id === projectId)?.client?.id !== id) setProjectId(""); }}><option value="">No client</option>{(clients || []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        </div>
        <div className="work-form-actions"><button type="button" className="work-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button type="submit" className="work-primary" disabled={busy || !title.trim()}><Plus size={16}/> Save task</button></div>
      </form>}
      <div className="work-list-toolbar"><div className="work-filters">{[["open", "Open"], ["today", "Today"], ["all", "All tasks"], ["done", "Done"]].map(([id, label]) => <button key={id} className={filter === id ? "is-active" : ""} onClick={() => setFilter(id)}>{label}{id === "today" && dueToday > 0 ? ` · ${dueToday}` : ""}</button>)}</div><label className="work-search"><Search size={15}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a task" /></label></div>
      <section className="work-task-list" aria-label="Tasks">
        {taskError ? <div className="work-empty"><h2>Couldn’t load your tasks</h2><p>{taskError.message}</p><button className="work-secondary" onClick={() => refreshTasks()}>Try again</button></div> : !tasks ? <div className="work-empty">Loading your work…</div> : visibleTasks.length ? visibleTasks.map((task) => <article key={task.id} className={`work-task ${task.status === "fait" ? "is-done" : ""}`}>
          <button className={`work-check ${task.status === "fait" ? "is-done" : ""}`} onClick={() => updateTask(task, { status: task.status === "fait" ? "a_faire" : "fait" })} aria-label={task.status === "fait" ? `Reopen ${task.title}` : `Complete ${task.title}`} disabled={busy}>{task.status === "fait" ? <Check size={15}/> : <span/>}</button>
          <div className="work-task-main"><h3>{task.title}</h3>{task.description && <p>{task.description}</p>}<div className="work-task-meta">{task.dueDate && <span className={new Date(task.dueDate) < today && task.status !== "fait" ? "is-overdue" : ""}><Clock3 size={13}/>{day.format(new Date(task.dueDate))}</span>}{task.project && <Link href="/projects"><BriefcaseBusiness size={13}/>{task.project.name}</Link>}{task.client && <Link href={`/clients/${task.client.id}`}><Users size={13}/>{task.client.name}</Link>}</div></div>
          <label className="work-priority"><span className={`work-priority-dot ${task.priority}`}/><select aria-label={`Priority for ${task.title}`} value={task.priority} onChange={(event) => updateTask(task, { priority: event.target.value })}><option value="urgente">Urgent</option><option value="haute">High</option><option value="normale">Normal</option><option value="basse">Low</option></select></label>
        </article>) : <div className="work-empty"><span className="work-empty-mark"><Check size={21}/></span><h2>{filter === "done" ? "No completed tasks yet" : query ? "No matching tasks" : filter === "today" ? "Nothing due today" : "Your next move starts here"}</h2><p>{filter === "open" && !query ? "Add an action and attach it to a client or project when it belongs there." : "Change the filter or search term to see other work."}</p>{filter === "open" && !query && <button className="work-primary" onClick={() => setFormOpen(true)}><Plus size={16}/> Add your first task</button>}</div>}
      </section>
    </>}

    {view === "projects" && <section className="work-records">{!projects ? <div className="work-empty">Loading projects…</div> : projects.length ? projects.map((project) => <Link key={project.id} href="/projects" className="work-record"><div className="work-record-icon"><BriefcaseBusiness size={19}/></div><div><h2>{project.name}</h2><p>{project.client?.name || "Internal project"} · {project.tasks.filter((task) => task.status !== "fait").length} open tasks{project.dueDate ? ` · Due ${day.format(new Date(project.dueDate))}` : ""}</p></div><span className="work-record-status">{project.status.replace("_", " ")}</span><span className="work-arrow">↗</span></Link>) : <div className="work-empty"><h2>No projects yet</h2><p>Create a project to group the tasks that move your business forward.</p><button className="work-primary" onClick={() => setFormOpen(true)}><Plus size={16}/> Create project</button></div>}</section>}

    {view === "clients" && <section className="work-records">{!clients ? <div className="work-empty">Loading clients…</div> : clients.length ? clients.map((client) => <Link key={client.id} href={`/clients/${client.id}`} className="work-record"><div className="work-record-icon"><Users size={19}/></div><div><h2>{client.name}</h2><p>{client.projects.length} projects · {(tasks || []).filter((task) => task.client?.id === client.id && task.status !== "fait").length} open tasks</p></div><span className="work-record-status">{client.status}</span><span className="work-arrow">↗</span></Link>) : <div className="work-empty"><h2>No clients yet</h2><p>Add a client to keep their projects and next steps together.</p><button className="work-primary" onClick={() => setFormOpen(true)}><Plus size={16}/> Add a client</button></div>}</section>}
    <div className="work-footer-links"><span>Need the full record?</span><Link href="/projects">Manage projects ↗</Link><Link href="/clients">Manage clients ↗</Link><button onClick={() => { void refreshProjects(); void refreshClients(); }}>Refresh data</button></div>
  </main>;
}

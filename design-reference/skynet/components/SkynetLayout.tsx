"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import * as Icons from "lucide-react";
import { signOut } from "next-auth/react";
import { NAV_ITEMS } from "@/lib/constants";
import { AgentChatWindow } from "./AgentChatWindow";
import { CommandPalette } from "./CommandPalette";
import { SkynetMark } from "./SkynetMark";
import { PageTransition } from "./PageTransition";
import { OnboardingChecklist } from "./OnboardingChecklist";
type Me = { role?: string; clientId?: string; email?: string };
type Notification = {
  id: string;
  type: string;
  titre: string;
  message?: string;
  href?: string;
  lu?: boolean;
  created_at?: string;
};
export function SkynetLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [chat, setChat] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState("");
  const portalMatch = path.match(/^\/espace\/([^/]+)/);
  const isPortal = Boolean(portalMatch && portalMatch[1] !== "login");
  const portalClientId = portalMatch?.[1] || "";
  useEffect(() => {
    if (path !== "/login" && path !== "/espace/login" && !isPortal)
      void fetch("/api/me", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then(setMe)
        .catch(() => null);
  }, [path, isPortal]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
  useEffect(() => {
    if (isPortal || path === "/login" || path === "/espace/login" || me?.role !== "admin") return;
    const refreshNotifications = () => {
      setNotificationsLoading(true);
      void fetch("/api/notifications", { cache: "no-store" })
        .then(async (response) => {
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || "Notifications indisponibles.");
          setNotifications(data.records || []);
          setNotificationsError("");
        })
        .catch((error) => setNotificationsError(error instanceof Error ? error.message : "Notifications indisponibles."))
        .finally(() => setNotificationsLoading(false));
    };
    refreshNotifications();
    const timer = window.setInterval(refreshNotifications, 30000);
    return () => window.clearInterval(timer);
  }, [path, me?.role, isPortal]);
  if (path === "/login" || path === "/espace/login") return <>{children}</>;
  if (isPortal) {
    const portalItems = [
      { label: "Vue d’ensemble", href: `/espace/${portalClientId}`, icon: "LayoutDashboard" },
      { label: "Reportings partagés", href: `/espace/${portalClientId}/reporting`, icon: "FileText" },
    ];
    return (
      <div className="sky-layout min-h-screen bg-[var(--bg-base)]" data-client-portal="true">
        <aside className="glass-nav fixed inset-y-4 left-4 z-30 flex w-[252px] flex-col rounded-[28px] max-md:left-2 max-md:w-[252px] max-md:-translate-x-[110%] md:translate-x-0">
          <div className="flex h-[82px] items-center gap-3 px-5"><SkynetMark /></div>
          <nav className="scrollbar min-h-0 flex-1 space-y-2 overflow-y-auto px-3 pt-5" aria-label="Navigation de votre espace">
            {portalItems.map((item) => {
              const I = (Icons as any)[item.icon] || Icons.Circle;
              const active = path === item.href || path.startsWith(item.href + "/");
              return <Link key={item.href} href={item.href} data-active={active} className="sky-nav-link group flex items-center gap-3 rounded-2xl px-3 py-3 text-sm transition"><I size={18} strokeWidth={1.8} /><span>{item.label}</span></Link>;
            })}
          </nav>
          <div className="border-t border-white/10 p-3">
            <div className="flex items-center gap-3 rounded-2xl px-2 py-2"><div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent/15 text-xs font-bold text-accent">C</div><div className="min-w-0"><div className="truncate text-xs font-semibold">Espace entreprise</div><div className="label mt-0.5">Accès client</div></div></div>
            <button onClick={() => void signOut({ callbackUrl: "/espace/login" })} className="sky-menu-button mt-2 w-full rounded-xl px-2 py-2 text-left text-xs">Déconnexion</button>
          </div>
        </aside>
        <main className="min-h-screen md:ml-[276px]">
          <header className="glass-nav sticky top-0 z-20 flex min-h-[82px] items-center justify-between border-x-0 border-t-0 rounded-none px-8 max-md:px-4">
            <div className="flex min-w-0 items-center gap-3"><button type="button" aria-label="Revenir à la page précédente" title="Page précédente" onClick={() => { if (window.history.length > 1) router.back(); else router.push(`/espace/${portalClientId}`); }} className="glass-control grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white/65 transition hover:border-accent hover:text-accent"><Icons.ArrowLeft size={17} /></button><div className="text-lg font-semibold">Mon espace</div></div>
            <div className="text-xs text-white/45">Données de votre entreprise</div>
          </header>
          <div className="sky-page-content min-w-0 p-8 max-md:p-4"><PageTransition>{children}</PageTransition></div>
        </main>
      </div>
    );
  }
  const isClient = me?.role === "client" && !!me.clientId;
  const items = me === null
    ? []
    : isClient
    ? [
        {
          label: "Tableau de bord",
          href: `/espace/${me?.clientId}`,
          icon: "LayoutDashboard",
        },
        {
          label: "Reporting",
          href: `/espace/${me?.clientId}/reporting`,
          icon: "ChartNoAxesCombined",
        },
      ]
    : me.role === "admin" ? NAV_ITEMS : [];
  return (
    <div className="sky-layout min-h-screen bg-[var(--bg-base)]" data-sky-open={chat}>
      {mobileOpen && <button aria-label="Fermer le menu" onClick={() => setMobileOpen(false)} className="sky-mobile-scrim fixed inset-0 z-20 md:hidden" />}
      <aside
        data-sky-nav
        id="primary-navigation"
        className={`glass-nav fixed inset-y-4 left-4 z-30 flex flex-col rounded-[28px] transition-all duration-500 ${collapsed ? "w-[76px]" : "w-[252px]"} max-md:left-2 max-md:w-[252px] ${mobileOpen ? "max-md:translate-x-0" : "max-md:-translate-x-[110%]"}`}
      >
        <div className="flex h-[82px] items-center gap-3 px-5">
          <SkynetMark compact={collapsed} />
        </div>
        <nav className="scrollbar min-h-0 flex-1 space-y-2 overflow-y-auto px-3 pt-5">
          {(() => {
            const activeHref = items
              .filter((item) => path === item.href || path.startsWith(item.href + "/"))
              .sort((a, b) => b.href.length - a.href.length)[0]?.href;
            return items.map((item) => {
              const I = (Icons as any)[item.icon] || Icons.Circle;
              const active = item.href === activeHref;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  title={collapsed ? item.label : undefined}
                  data-active={active}
                  className={`sky-nav-link group flex items-center gap-3 rounded-2xl px-3 py-3 text-sm transition-all duration-300 ${collapsed ? "justify-center" : ""}`}
                >
                  <I size={18} strokeWidth={1.8} />
                  {(!collapsed || mobileOpen) && <span>{item.label}</span>}
                </Link>
              );
            });
          })()}
        </nav>
        <div className="border-t border-white/10 p-3">
          <div
            className={`mt-3 flex items-center gap-3 rounded-2xl px-2 py-2 ${collapsed ? "justify-center" : ""}`}
          >
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-bold">
              {isClient ? "CL" : "SI"}
            </div>
            {(!collapsed || mobileOpen) && (
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold">
                  {isClient ? me?.email : "Steve Inacio"}
                </div>
                <div className="label mt-0.5">
                  {isClient ? "Client" : "Administrateur"}
                </div>
              </div>
            )}
          </div>
          <button
            onClick={() => void signOut({ callbackUrl: isClient ? "/espace/login" : "/login" })}
            className={`mt-2 w-full rounded-xl px-2 py-2 text-left text-xs text-white/45 hover:bg-white/[.06] hover:text-white ${collapsed ? "text-center" : ""}`}
          >
            {collapsed ? <Icons.LogOut size={15} className="mx-auto" aria-label="Déconnexion" /> : "Déconnexion"}
          </button>
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="mt-2 w-full text-xs text-white/40 hover:text-white"
          >
            {collapsed ? <Icons.PanelLeftOpen size={15} className="mx-auto" aria-label="Ouvrir la barre latérale" /> : <span className="inline-flex items-center gap-2"><Icons.PanelLeftClose size={15} /> Réduire</span>}
          </button>
        </div>
      </aside>
      <main data-sky-main
        className={`min-h-screen transition-[margin,padding] duration-300 ${collapsed ? "ml-[100px]" : "ml-[276px]"} ${chat ? "sky-main-open" : ""} max-md:ml-0`}
      >
        <header className="glass-nav sticky top-0 z-20 flex min-h-[82px] items-center justify-between border-x-0 border-t-0 rounded-none px-8 max-md:px-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Revenir à la page précédente"
              title="Page précédente"
              onClick={() => {
                if (window.history.length > 1) router.back();
                else router.push("/dashboard");
              }}
              className="sky-menu-button glass-control grid h-10 w-10 shrink-0 place-items-center rounded-xl transition"
            >
              <Icons.ArrowLeft size={17} />
            </button>
            <div className="mt-1 text-lg font-semibold">
              {isClient
                ? "Mon espace"
                : path === "/dashboard"
                  ? "Ma journée"
                  : path.split("/")[1]?.replace(/-/g, " ") || "SKYNET"}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSearchOpen(true)}
              className="glass-control hidden cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs text-white/55 md:flex"
            >
              <Icons.Search size={15} />
              <span>Rechercher</span>
              <span className="mono ml-5 rounded border border-white/10 px-1.5 py-0.5 text-[10px]">
                ⌘ K
              </span>
            </button>
            <div className="relative flex items-center gap-2">
              <button
              onClick={() => setMobileOpen((value) => !value)}
              aria-label="Ouvrir le menu"
              aria-expanded={mobileOpen}
              aria-controls="primary-navigation"
              className="sky-menu-button glass-control grid h-10 w-10 place-items-center rounded-xl md:hidden"
            ><Icons.Menu size={17} /></button>
            <button
                aria-label="Notifications"
                onClick={() => setNotificationsOpen((value) => !value)}
                className="sky-menu-button glass-control relative grid h-10 w-10 place-items-center rounded-xl"
              >
                <Icons.Bell size={17} />
                {notifications.some((notification) => !notification.lu) && (
                  <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-accent" />
                )}
              </button>
              {notificationsOpen && (
                <div className="absolute right-0 top-12 z-50 max-h-[min(70vh,560px)] w-[min(390px,calc(100vw-24px))] overflow-y-auto rounded-2xl border border-[var(--border-glass)] bg-[var(--bg-elevated)] p-2 text-[var(--text-primary)] shadow-2xl">
                  <div className="flex items-center justify-between px-3 py-2">
                    <span className="text-sm font-semibold">Notifications</span>
                    <span className="text-xs text-[var(--text-secondary)]">{notifications.filter((notification) => !notification.lu).length} non lue(s)</span>
                  </div>
                  {notificationsError && <p role="alert" className="mx-2 my-1 rounded-lg border border-red-500/25 bg-red-500/5 p-3 text-xs text-red-700">{notificationsError} Le contenu sera actualisé automatiquement.</p>}
                  {notificationsLoading && !notifications.length && <p role="status" className="px-3 py-3 text-xs text-[var(--text-secondary)]">Chargement…</p>}
                  {([false, true] as const).map((decision) => {
                    const group = notifications.filter((notification) => (notification.type === "decision" || notification.type === "agent_task" || notification.type.endsWith("_decision")) === decision);
                    return <section key={String(decision)} className="mt-2">
                      <h3 className={`flex items-center gap-2 border-t border-[var(--border-glass)] px-3 py-2 text-xs font-semibold ${decision ? "text-amber-700" : "text-[var(--text-secondary)]"}`}>
                        {decision ? <Icons.CircleAlert size={14}/> : <Icons.Info size={14}/>} {decision ? "À décider" : "Informations"}<span className="ml-auto font-normal">{group.length}</span>
                      </h3>
                      {group.map((notification) => <article key={notification.id} className={`border-t border-[var(--border-glass)] px-3 py-3 ${notification.lu ? "opacity-60" : ""}`}>
                        <div className="flex items-start gap-2"><div className="min-w-0 flex-1"><div className="text-xs font-semibold">{notification.titre}</div><p className="mt-1 text-xs leading-5 text-[var(--text-secondary)]">{notification.message || "Détail non fourni."}</p><p className="mt-2 text-[10px] text-[var(--text-muted)]">{notification.created_at ? new Date(notification.created_at).toLocaleString("fr-FR") : "Date non renseignée"}</p></div>
                          {!notification.lu && <button type="button" title="Marquer comme lue" aria-label={`Marquer « ${notification.titre} » comme lue`} onClick={() => { void fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: notification.id }) }).then((response) => { if (!response.ok) throw new Error("Lecture non enregistrée"); setNotifications((current) => current.map((row) => row.id === notification.id ? { ...row, lu: true } : row)); }).catch(() => setNotificationsError("Impossible d’enregistrer la lecture.")); }} className="shrink-0 rounded-lg px-2 py-1 text-[10px] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]">Lu</button>}</div>
                        {notification.href && <Link href={notification.href} onClick={() => setNotificationsOpen(false)} className="accent-link mt-2 inline-flex items-center gap-1 text-xs">Ouvrir la fiche <Icons.ArrowUpRight size={12}/></Link>}
                      </article>)}
                      {!group.length && <p className="px-3 py-2 text-xs text-[var(--text-secondary)]">Aucune {decision ? "décision en attente" : "information"}.</p>}
                    </section>;
                  })}
                  <div className="border-t border-[var(--border-glass)] px-3 py-2 text-[10px] text-[var(--text-secondary)]">{notifications.length} notification(s) chargée(s), maximum 30.</div>
                </div>
              )}
            </div>
          </div>
        </header>
        <div className="sky-page-content min-w-0 p-8 max-md:p-4">
          <PageTransition>{path === "/dashboard" && <OnboardingChecklist />}{children}</PageTransition>
        </div>
      </main>
      {me?.role === "admin" && <AgentChatWindow open={chat} onOpen={() => setChat(true)} onClose={() => setChat(false)} />}
      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}

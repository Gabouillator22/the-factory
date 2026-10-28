"use client";
import useSWR from "swr";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Search,
  Radar,
  LayoutDashboard,
  Lightbulb,
  Command,
  ChevronDown,
  ChevronLeft,
  Clapperboard,
  SlidersHorizontal,
  MessageSquareText,
  Menu,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import AutonomyToggle from "./autonomy-toggle";

const fetcher = (url: string) => fetch(url).then((response) => response.json());
const groups = [
  {
    name: "Cockpit",
    icon: LayoutDashboard,
    links: [
      { label: "Studio", href: "/studio" },
      { label: "Dashboard", href: "/" },
      { label: "Today", href: "/today" },
      { label: "Metrics", href: "/analytics" },
    ],
  },
  {
    name: "Ideation",
    icon: Lightbulb,
    links: [
      { label: "Pillars", href: "/pillars" },
      { label: "Content ideas", href: "/ideas" },
      { label: "Platforms", href: "/platforms" },
    ],
  },
  {
    name: "Production",
    icon: Clapperboard,
    links: [
      { label: "Dashboard", href: "/production" },
      { label: "Pipeline", href: "/production/pipeline" },
      { label: "Shoot mode", href: "/production/shoot" },
      { label: "Instagram", href: "/platforms?p=instagram" },
      { label: "YouTube", href: "/platforms?p=youtube" },
      { label: "X", href: "/platforms?p=x" },
      { label: "LinkedIn", href: "/platforms?p=linkedin" },
      { label: "TikTok", href: "/platforms?p=tiktok" },
    ],
  },
  {
    name: "Automation",
    icon: MessageSquareText,
    links: [
      { label: "Instagram flows", href: "/automation" },
      { label: "Inbox", href: "/automation/inbox" },
      { label: "Contacts", href: "/automation/contacts" },
      { label: "AI Manager", href: "/automation/ai" },
    ],
  },
  {
    name: "Settings",
    icon: SlidersHorizontal,
    links: [
      { label: "General", href: "/settings" },
      { label: "AI providers", href: "/settings/ai" },
      { label: "AI fields", href: "/agents/fields" },
      { label: "AI agents", href: "/agents" },
      { label: "Agent prompts", href: "/agents/settings" },
    ],
  },
];

export function FactoryShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { data } = useSWR("/api/db", fetcher);
  const { data: scraping } = useSWR("/api/research?limit=20", fetcher);
  const scrapingLinks = [
    { label: "All posts", href: "/research", count: scraping?.stats?.reduce((sum: number, item: any) => sum + item.total, 0) },
    ...((scraping?.stats || []).filter((item: any) => item.total > 0).map((item: any) => ({ label: item.platform === "youtube" ? "YouTube" : item.platform.charAt(0).toUpperCase() + item.platform.slice(1), href: `/research/${item.platform}`, count: item.total - item.transformed }))),
    { label: "Creators", href: "/research/competitors", count: scraping?.creatorCount },
    { label: "Pillars made", href: "/research/converted", count: scraping?.convertedCount },
  ];
  const navGroups = [groups[0], groups[1], { name: "Scraping", icon: Radar, links: scrapingLinks }, ...groups.slice(2)];
  const [open, setOpen] = useState<string[]>(
    navGroups
      .filter((group) =>
        group.links.some(
          (link) =>
            path === link.href.split("?")[0] ||
            path.startsWith(`${link.href.split("?")[0]}/`),
        ),
      )
      .map((group) => group.name),
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => setMobileOpen(false), [path]);
  return (
    <div className="factory">
      {mobileOpen && (
        <button
          className="mobile-nav-overlay"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside className={`sidebar${mobileOpen ? " mobile-open" : ""}`}>
        <div className="sidebar-head">
          <Link href="/" className="brand">
            <span className="brand-mark">F</span>
            <span>
              <strong>THE FACTORY</strong>
              <small>CONTENT OS</small>
            </span>
          </Link>
          <button
            className="mobile-nav-close"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
        <nav className="nav grouped-nav">
          {navGroups.map((group) => {
            const active = group.links.some(
              (link) =>
                path === link.href.split("?")[0] ||
                path.startsWith(`${link.href.split("?")[0]}/`),
            );
            const expanded = open.includes(group.name);
            return (
              <section className="nav-group" key={group.name}>
                <button
                  type="button"
                  aria-expanded={expanded}
                  className={`nav-group-trigger${active ? " active" : ""}`}
                  onClick={() =>
                    setOpen((current) =>
                      expanded
                        ? current.filter((x) => x !== group.name)
                        : [...current, group.name],
                    )
                  }
                >
                  <group.icon size={16} />
                  <span>{group.name}</span>
                  <ChevronDown
                    className={
                      expanded ? "nav-chevron expanded" : "nav-chevron"
                    }
                    size={14}
                  />
                </button>
                {expanded && (
                  <div className="nav-subitems">
                    {group.links.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        onClick={() => setMobileOpen(false)}
                        className={
                          path === link.href.split("?")[0] ||
                          path.startsWith(`${link.href.split("?")[0]}/`)
                            ? "active"
                            : ""
                        }
                      >
                        <>{link.label}{"count" in link && typeof link.count === "number" ? <small className="nav-count">{link.count}</small> : null}</>
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </nav>
        <div className="side-status">
          <AutonomyToggle />
          <span className="live" /> Live data
          <br />
          <small>
            {data ? `${data.pieces || 0} connected pieces` : "Connecting…"}
          </small>
        </div>
      </aside>
      <main>
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-nav-toggle"
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={18} />
            </button>
            <button
              className="back-button"
              type="button"
              onClick={() => {
                if (window.history.length > 1) window.history.back();
                else window.location.assign("/");
              }}
            >
              <ChevronLeft size={16} />
              Back
            </button>
            <button
              className="search"
              type="button"
              onClick={() =>
                window.dispatchEvent(new Event("factory:open-search"))
              }
            >
              <Search size={16} />
              <span>Search The Factory</span>
              <kbd>
                <Command size={11} />K
              </kbd>
            </button>
          </div>
          <div className="top-actions" />
        </header>
        {children}
      </main>
    </div>
  );
}

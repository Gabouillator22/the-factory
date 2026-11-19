"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BriefcaseBusiness,
  Camera,
  Crosshair,
  LayoutDashboard,
  Map as MapIcon,
  UserRound,
} from "lucide-react";

const TABS = [
  { href: "/today", label: "Today", icon: LayoutDashboard, match: ["/today", "/"] },
  { href: "/map", label: "Map", icon: MapIcon, match: ["/map"] },
  {
    href: "/tasks",
    label: "Work",
    icon: BriefcaseBusiness,
    match: ["/tasks", "/projects", "/clients", "/agenda", "/revenue"],
  },
  {
    href: "/missions",
    label: "Missions",
    icon: Crosshair,
    match: ["/missions", "/habits", "/goals", "/objectifs"],
  },
  {
    href: "/character",
    label: "Me",
    icon: UserRound,
    match: ["/character", "/cast", "/body", "/finance", "/properties", "/settings"],
  },
];

export function LyfeDock({ always = false }: { always?: boolean }) {
  const path = usePathname() || "/";
  const on = (match: string[]) =>
    match.some((item) => (item === "/" ? path === "/" : path === item || path.startsWith(`${item}/`)));
  const left = TABS.slice(0, 2),
    right = TABS.slice(2);
  const tab = (item: (typeof TABS)[number]) => {
    const active = on(item.match);
    return (
      <Link
        key={item.href}
        href={item.href}
        className={active ? "is-active" : ""}
        aria-current={active ? "page" : undefined}
      >
        <span className="lyfe-dock-icon">
          <item.icon size={21} strokeWidth={active ? 2.4 : 1.8} />
        </span>
        <b>{item.label}</b>
      </Link>
    );
  };
  return (
    <nav className={`lyfe-dock${always ? " is-always" : ""}`} aria-label="Game navigation">
      {left.map(tab)}
      <button
        type="button"
        className="lyfe-dock-capture"
        aria-label="Capture proof"
        onClick={() => window.dispatchEvent(new CustomEvent("factory:open-capture"))}
      >
        <Camera size={24} strokeWidth={2.2} />
      </button>
      {right.map(tab)}
    </nav>
  );
}

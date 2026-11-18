"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Camera, Map, ShoppingBag, UserRound, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { pendingMutationCount, replayOfflineMutations } from "../../lib/client/offline-mutations";
import { gsap, registerLyfeMotion, useGSAP } from "../../lib/client/gsap";

const tabs = [
  { href: "/today", label: "Today", Icon: Zap },
  { href: "/map", label: "Map", Icon: Map },
  { href: "capture", label: "Capture", Icon: Camera },
  { href: "/shop", label: "Shop", Icon: ShoppingBag },
  { href: "/character", label: "Me", Icon: UserRound },
];

export function LyfeAppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const contentRef = useRef<HTMLElement>(null);
  const [pending, setPending] = useState(0);
  const context = pathname === "/today" ? { kicker: "TODAY'S RUN", title: "Keep the day moving", detail: "Your timeline, proof and progress stay together on the live board.", href: "/tasks", action: "Open Work" }
    : pathname === "/shop" ? { kicker: "REWARD DETAIL", title: "Choose your next unlock", detail: "Reward details and your wallet activity will appear alongside the catalog.", href: "/character", action: "View character" }
    : pathname === "/history" ? { kicker: "DAY DETAIL", title: "Your record, in context", detail: "Select a day to review execution, training and proof photos.", href: "/today", action: "Back to Today" }
    : pathname === "/map" ? { kicker: "WORLD STATUS", title: "Your next location", detail: "Open a mission pin to see its brief and destination.", href: "/today", action: "View today's missions" }
    : { kicker: "L.Y.F.E", title: "One day at a time", detail: "Build the next action, then log it from the live board.", href: "/today", action: "Go to Today" };

  useGSAP(() => {
    const node = contentRef.current;
    if (!node) return;
    const media = gsap.matchMedia(node);
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.from(node.children, { y: 10, autoAlpha: 0, duration: 0.25, stagger: 0.035, ease: "lyfe.out", clearProps: "all" });
    });
    return () => media.revert();
  }, { dependencies: [pathname], scope: contentRef, revertOnUpdate: true });

  useEffect(() => {
    const node = contentRef.current;
    if (!node) return;
    const key = `lyfe-scroll:${pathname}`;
    node.scrollTop = Number(sessionStorage.getItem(key) || 0);
    const save = () => sessionStorage.setItem(key, String(node.scrollTop));
    node.addEventListener("scroll", save, { passive: true });
    return () => node.removeEventListener("scroll", save);
  }, [pathname]);

  useEffect(() => {
    registerLyfeMotion();
    void pendingMutationCount().then(setPending);
    const update = (event: Event) => setPending(Number((event as CustomEvent).detail) || 0);
    window.addEventListener("lyfe:queue-count", update);
    const online = () => void replayOfflineMutations().then(() => pendingMutationCount().then(setPending));
    window.addEventListener("online", online);
    return () => { window.removeEventListener("lyfe:queue-count", update); window.removeEventListener("online", online); };
  }, []);

  return (
    <div className="lyfe-app" data-lyfe-shell>
      <header className="lyfe-topbar">
        <Link href="/today" className="lyfe-mark" aria-label="L.Y.F.E Today">L<span>.</span>Y<span>.</span>F<span>.</span>E</Link>
        <span className="lyfe-topbar-title">{pathname === "/today" ? "TODAY" : pathname.slice(1).replaceAll("/", " · ").toUpperCase()}{pending > 0 && <small className="lyfe-pending-pill">{pending} pending</small>}</span>
        <Link href="/tasks" className="lyfe-work-link">WORK <span aria-hidden="true">↗</span></Link>
      </header>
      <main ref={contentRef} className="lyfe-scroll-content"><div className="lyfe-main-column">{children}</div><aside className="lyfe-context-panel" aria-label="Context panel"><p className="lyfe-kicker">{context.kicker}</p><h2>{context.title}</h2><p>{context.detail}</p><Link className="lyfe-context-link" href={context.href}>{context.action}<span aria-hidden="true"> ↗</span></Link></aside></main>
      <nav className="lyfe-tabbar" aria-label="Main navigation">
        {tabs.map(({ href, label, Icon }) => href === "capture" ? (
          <button key={href} type="button" className="lyfe-tab lyfe-capture-tab" aria-label="Capture a photo" onClick={() => window.dispatchEvent(new Event("factory:open-capture"))}>
            <span className="lyfe-capture-button"><Icon size={21} strokeWidth={2.2} /></span><small>{label}</small>
          </button>
        ) : (
          <Link key={href} href={href} className="lyfe-tab" aria-current={pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined}>
            <Icon size={20} strokeWidth={1.8} /><small>{label}</small>
          </Link>
        ))}
      </nav>
    </div>
  );
}

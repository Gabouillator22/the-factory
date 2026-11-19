"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Camera, Map, Menu, ShoppingBag, UserRound, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { pendingMutationCount, replayOfflineMutations } from "../../lib/client/offline-mutations";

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
    void pendingMutationCount().then(setPending);
    const update = (event: Event) => setPending(Number((event as CustomEvent).detail) || 0);
    window.addEventListener("lyfe:queue-count", update);
    const online = () => void replayOfflineMutations().then(() => pendingMutationCount().then(setPending));
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("lyfe:queue-count", update);
      window.removeEventListener("online", online);
    };
  }, []);

  return (
    <div className="lyfe-app" data-lyfe-shell>
      <header className="lyfe-topbar">
        <button
          type="button"
          className="lyfe-menu-trigger"
          aria-label="Open all pages"
          onClick={() => window.dispatchEvent(new Event("factory:open-navigation"))}
        >
          <Menu size={20} />
        </button>
        <Link href="/today" className="lyfe-mark" aria-label="L.Y.F.E Today">
          L<span>.</span>Y<span>.</span>F<span>.</span>E
        </Link>
        <span className="lyfe-topbar-title">
          {pathname === "/today" ? "TODAY" : pathname.slice(1).replaceAll("/", " · ").toUpperCase()}
          {pending > 0 && <small className="lyfe-pending-pill">{pending} pending</small>}
        </span>
        <Link href="/tasks" className="lyfe-work-link">
          WORK <span aria-hidden="true">↗</span>
        </Link>
      </header>
      <main ref={contentRef} className="lyfe-scroll-content">
        <div className="lyfe-main-column">{children}</div>
      </main>
      <nav className="lyfe-tabbar" aria-label="Main navigation">
        {tabs.map(({ href, label, Icon }) =>
          href === "capture" ? (
            <button
              key={href}
              type="button"
              className="lyfe-tab lyfe-capture-tab"
              aria-label="Capture a photo"
              onClick={() => window.dispatchEvent(new Event("factory:open-capture"))}
            >
              <span className="lyfe-capture-button">
                <Icon size={21} strokeWidth={2.2} />
              </span>
              <small>{label}</small>
            </button>
          ) : (
            <Link
              key={href}
              href={href}
              className="lyfe-tab"
              aria-current={pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined}
            >
              <Icon size={20} strokeWidth={1.8} />
              <small>{label}</small>
            </Link>
          ),
        )}
      </nav>
    </div>
  );
}

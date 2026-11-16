"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Command } from "cmdk";
import { motion } from "framer-motion";
import { MessageCircle, Send, X } from "lucide-react";
import { create } from "zustand";
import useSWR from "swr";
import { ViewportPortal } from "./viewport-backdrop";
const fetcher = (u: string) => fetch(u).then((r) => r.json());
type UiState = { heliosOpen: boolean; toggleHelios: () => void };
export const useUiStore = create<UiState>((set) => ({
  heliosOpen: false,
  toggleHelios: () => set((s) => ({ heliosOpen: !s.heliosOpen })),
}));
const pages = [
  ["Dashboard", "/"],
  ["Today", "/today"],
  ["Metrics", "/analytics"],
  ["Pillars", "/pillars"],
  ["Content ideas", "/ideas"],
  ["Competitors", "/competitors"],
  ["Platforms", "/platforms"],
  ["Production", "/production"],
  ["Production pipeline", "/production/pipeline"],
  ["Shoot mode", "/production/shoot"],
  ["AI settings", "/settings/ai"],
  ["AI fields", "/agents/fields"],
  ["AI agents", "/agents"],
  ["Settings", "/settings"],
];
export default function AppChrome({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [palette, setPalette] = useState(false);
  const [query, setQuery] = useState("");
  const [chat, setChat] = useState("");
  const [messages, setMessages] = useState<{ role: string; text: string }[]>(
    [],
  );
  const { heliosOpen, toggleHelios } = useUiStore();
  const { data: results } = useSWR(
    query ? `/api/search?q=${encodeURIComponent(query)}` : null,
    fetcher,
  );
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette(true);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        toggleHelios();
      }
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [toggleHelios]);
  useEffect(() => {
    const open = () => setPalette(true);
    window.addEventListener("factory:open-search", open);
    return () => window.removeEventListener("factory:open-search", open);
  }, []);
  useEffect(() => {
    if (pathname === "/login") return;
    fetch("/api/settings")
      .then((r) => r.json())
      .then((s) => {
        const saved = s.theme?.accent;
        const value = typeof saved === "string" && /^#[0-9a-f]{6}$/i.test(saved) && !["#3b82f6", "#8ab6a3", "#cfe6ff"].includes(saved.toLowerCase()) ? saved : "#7143b6";
        document.documentElement.style.setProperty("--accent", value);
        const hex = value.replace("#", "");
        if (hex.length === 6) {
          const rgb = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ");
          document.documentElement.style.setProperty("--accent-rgb", rgb);
        }
      })
      .catch(() => {});
  }, [pathname]);
  async function send() {
    if (!chat.trim()) return;
    const text = chat;
    setChat("");
    setMessages((m) => [...m, { role: "user", text }]);
    const r = await fetch("/api/agents/helios-chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: text }),
    });
    const j = await r.json();
    setMessages((m) => [
      ...m,
      {
        role: "assistant",
        text: j.message || j.error || "I could not answer right now.",
      },
    ]);
  }
  if (pathname === "/login") return <>{children}</>;
  return (
    <div>
      {children}
      <button
        className="helios-fab"
        onClick={toggleHelios}
        aria-label="Open Helios"
      >
        <MessageCircle size={20} />
      </button>
      {heliosOpen && (
        <motion.aside
          initial={{ x: 400 }}
          animate={{ x: 0 }}
          className="helios-drawer"
        >
          <div className="drawer-head">
            <div>
              <p className="eyebrow">PERSISTENT AGENT</p>
              <h2>Helios</h2>
            </div>
            <button className="icon-button" onClick={toggleHelios}>
              <X size={18} />
            </button>
          </div>
          <div className="helios-messages">
            {messages.length === 0 && (
              <p className="muted">Ask Helios about your content system.</p>
            )}
            {messages.map((m, i) => (
              <div className={`helios-message ${m.role}`} key={i}>
                {m.text}
              </div>
            ))}
          </div>
          <div className="helios-input">
            <input
              value={chat}
              onChange={(e) => setChat(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder="Ask Helios…"
            />
            <button className="button primary button-sm" onClick={send}>
              <Send size={15} />
            </button>
          </div>
        </motion.aside>
      )}
      {palette && (
        <ViewportPortal>
          <div
            className="palette-backdrop"
            onMouseDown={(e) =>
              e.target === e.currentTarget && setPalette(false)
            }
          >
            <Command className="command-palette">
              <Command.Input
                autoFocus
                value={query}
                onValueChange={setQuery}
                placeholder="Search pages, pillars, content and hooks…"
              />
              <Command.List>
                <Command.Empty>No results.</Command.Empty>
                <Command.Group heading="Navigation">
                  {pages.map(([label, href]) => (
                    <Command.Item
                      key={href}
                      onSelect={() => {
                        setPalette(false);
                        router.push(href);
                      }}
                    >
                      {label}
                    </Command.Item>
                  ))}
                </Command.Group>
                {results?.ideas?.length > 0 && (
                  <Command.Group heading="Pillars">
                    {results.ideas.map((x: any) => (
                      <Command.Item
                        key={x.id}
                        onSelect={() => {
                          setPalette(false);
                          router.push(`/pillars/${x.id}`);
                        }}
                      >
                        {x.title}
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}
                {results?.pieces?.length > 0 && (
                  <Command.Group heading="Content">
                    {results.pieces.map((x: any) => (
                      <Command.Item
                        key={x.id}
                        onSelect={() => {
                          setPalette(false);
                          router.push(`/content/${x.id}`);
                        }}
                      >
                        {x.title || "Untitled content"}
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}
                <Command.Group heading="Actions">
                  <Command.Item
                    onSelect={() => {
                      setPalette(false);
                      router.push("/pillars");
                    }}
                  >
                    Browse pillars
                  </Command.Item>
                  <Command.Item
                    onSelect={() => {
                      setPalette(false);
                      toggleHelios();
                    }}
                  >
                    Open Helios chat
                  </Command.Item>
                </Command.Group>
              </Command.List>
            </Command>
          </div>
        </ViewportPortal>
      )}
    </div>
  );
}

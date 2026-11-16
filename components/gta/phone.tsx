"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { Activity, Banknote, Camera, ContactRound, Map, MessageCircle, Radio, Smartphone, X } from "lucide-react";
import { Radio as LifesiumRadio } from "./radio";

const apps = [
  { label: "Messages", href: "/cast", Icon: MessageCircle }, { label: "Missions", href: "/missions", Icon: Activity },
  { label: "Map", href: "/map", Icon: Map }, { label: "Radio", href: "#radio", Icon: Radio },
  { label: "Camera", href: "/captures", Icon: Camera }, { label: "Bank", href: "/finance", Icon: Banknote },
  { label: "Body", href: "/body", Icon: Activity }, { label: "Stats", href: "/character", Icon: Activity },
  { label: "Contacts", href: "/cast", Icon: ContactRound },
];
const fetcher = (url: string) => fetch(url).then((response) => response.json());

export function PhonePanel() {
  const [open, setOpen] = useState(false);
  const [app, setApp] = useState<string | null>(null);
  const { data } = useSWR("/api/notifications", fetcher, { refreshInterval: 30000 });
  useEffect(() => { const openPhone = () => { setOpen(true); setApp(null); }; window.addEventListener("factory:open-phone", openPhone); return () => window.removeEventListener("factory:open-phone", openPhone); }, []);
  useEffect(() => { const close = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); setApp(null); } }; window.addEventListener("keydown", close); return () => window.removeEventListener("keydown", close); }, []);
  const unread = Number(data?.unread || 0);
  return <div className="gta-phone-anchor"><button type="button" className={`gta-phone-trigger ${unread ? "has-message" : ""}`} aria-label={`Open phone${unread ? `, ${unread} unread messages` : ""}`} aria-expanded={open} onClick={() => { setOpen(!open); setApp(null); }}><span className="gta-phone-trigger-icon"><Smartphone size={21}/></span><small>PHONE</small>{unread > 0 && <i>{Math.min(unread, 9)}</i>}</button>{open && <section className="gta-phone-panel" aria-label="Lifesium phone"><header><span><i/>LIFESIUM MOBILE</span><button type="button" aria-label="Close phone" onClick={() => { setOpen(false); setApp(null); }}><X size={16}/></button></header><div className="gta-phone-screen">{app === "#radio" ? <><button className="gta-phone-back" onClick={() => setApp(null)}>‹ Apps</button><LifesiumRadio compact/></> : <><div className="gta-phone-status"><span>{new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date())}</span><span>PHUKET · LTE</span></div><h2>{app || "Home"}</h2><div className="gta-phone-app-grid">{apps.map(({ label, href, Icon }) => href === "#radio" ? <button key={label} onClick={() => setApp(href)}><Icon/><span>{label}</span></button> : <Link key={label} href={href} onClick={() => setOpen(false)}><Icon/><span>{label}</span>{label === "Messages" && unread > 0 && <i>{unread}</i>}</Link>)}</div><p className="gta-phone-note">{unread ? `${unread} new message${unread === 1 ? "" : "s"} from your crew.` : "Your crew will reach you here."}</p></>}</div><footer><span/></footer></section>}</div>;
}

"use client";

import Link from "next/link";
import { Phone, X } from "lucide-react";

export function IncomingCall({ mission, onDecline }: { mission?: any; onDecline?: () => void }) {
  if (!mission) return null;
  return <aside className="gta-phone-call" role="dialog" aria-label="Incoming call">
    <div className="gta-call-portrait">{mission.portraitUrl ? <img src={mission.portraitUrl} alt="" /> : mission.giverKey?.slice(0, 1)}</div>
    <p className="gta-kicker">Incoming call</p>
    <h2>{mission.giverKey || "The Cast"}</h2>
    <p className="muted">{mission.title}</p>
    <div className="gta-call-actions"><Link className="button primary" href={`/missions?focus=${mission.id}`}>Answer <Phone size={14} /></Link><button className="button" onClick={onDecline}><X size={14} /> Decline</button></div>
  </aside>;
}

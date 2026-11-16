"use client";
import { useEffect, useState } from "react";
import { Bell, BellOff, Send, Smartphone } from "lucide-react";
import { GlassCard } from "./ui";

type State = "loading" | "unsupported" | "needs_install" | "not_configured" | "denied" | "off" | "on";
function keyToBytes(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;

export function PushToggle() {
  const [state, setState] = useState<State>("loading");
  const [message, setMessage] = useState("");
  const [installEvent, setInstallEvent] = useState<any>(null);

  useEffect(() => {
    const onInstall = (event: Event) => { event.preventDefault(); setInstallEvent(event); };
    window.addEventListener("beforeinstallprompt", onInstall);
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) { setState(isIos() && !isStandalone() ? "needs_install" : "unsupported"); return; }
      const config = await fetch("/api/lifesium/push/subscribe").then((r) => r.json()).catch(() => ({}));
      if (!config.configured) { setState("not_configured"); return; }
      if (Notification.permission === "denied") { setState("denied"); return; }
      const registration = await navigator.serviceWorker.ready;
      setState((await registration.pushManager.getSubscription()) ? "on" : "off");
    })();
    return () => window.removeEventListener("beforeinstallprompt", onInstall);
  }, []);

  async function enable() {
    setMessage("");
    const permission = await Notification.requestPermission();
    if (permission !== "granted") { setState(permission === "denied" ? "denied" : "off"); return; }
    const config = await fetch("/api/lifesium/push/subscribe").then((r) => r.json());
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(config.publicKey) });
    const json = subscription.toJSON();
    const response = await fetch("/api/lifesium/push/subscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys, deviceLabel: `${isStandalone() ? "App" : "Browser"} · ${navigator.platform}` }) });
    if (response.ok) { setState("on"); setMessage("This device will now get missions, calls and briefs."); } else setMessage("Could not save this device. Try again.");
  }
  async function disable() {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) { await fetch("/api/lifesium/push/subscribe", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: subscription.endpoint }) }); await subscription.unsubscribe(); }
    setState("off"); setMessage("Notifications are off on this device.");
  }
  async function test() {
    const response = await fetch("/api/lifesium/push/test", { method: "POST" });
    setMessage(response.ok ? "Test sent. It should arrive in a few seconds." : "Test failed. Check the push keys.");
  }
  async function install() { if (!installEvent) return; installEvent.prompt(); await installEvent.userChoice; setInstallEvent(null); }

  return <GlassCard className="life-card">
    <p className="eyebrow">App · Notifications</p><h2>Install L.Y.F.E and get the calls</h2>
    <p className="muted">Missions, incoming calls, streak checks and the morning brief reach your phone and your computer, even when the app is closed. Quiet hours: 21:00 to 06:00.</p>
    {state === "needs_install" && <p><Smartphone size={15}/> On iPhone: open this page in Safari, tap Share, then Add to Home Screen. Open L.Y.F.E from the new icon, then come back here.</p>}
    {state === "unsupported" && <p className="muted">This browser cannot receive push notifications. Use Chrome, Edge, or the installed app on iPhone.</p>}
    {state === "not_configured" && <p className="muted">Push keys are missing on the server. Run <code>npx web-push generate-vapid-keys</code>, then set <code>VAPID_PUBLIC_KEY</code>, <code>VAPID_PRIVATE_KEY</code> and <code>VAPID_SUBJECT</code> in your environment and restart.</p>}
    {state === "denied" && <p className="error">Notifications are blocked for this site. Allow them in your browser or phone settings, then reload.</p>}
    <div className="life-actions">
      {state === "off" && <button className="button primary" type="button" onClick={enable}><Bell size={15}/> Turn on notifications</button>}
      {state === "on" && <><button className="button" type="button" onClick={test}><Send size={15}/> Send a test</button><button className="button" type="button" onClick={disable}><BellOff size={15}/> Turn off</button></>}
      {installEvent && <button className="button primary" type="button" onClick={install}><Smartphone size={15}/> Install the app</button>}
    </div>
    {message && <p className="muted" role="status">{message}</p>}
  </GlassCard>;
}

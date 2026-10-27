'use client';
import useSWR from 'swr';
const fetcher = (url: string) => fetch(url).then((response) => response.json());
export default function AutonomyToggle() { const { data, mutate } = useSWR('/api/settings', fetcher); const enabled = data?.autonomyEnabled !== false; return <button className={`autonomy-toggle ${enabled ? 'on' : 'off'}`} title="Toggle autonomous cron execution" onClick={async () => { await fetch('/api/settings', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ autonomyEnabled: !enabled }) }); mutate(); }}><span className="live" /> Autonomous: {enabled ? 'ON' : 'OFF'}</button>; }

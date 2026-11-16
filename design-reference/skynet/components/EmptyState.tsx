import Link from "next/link";
import type { ReactNode } from "react";
export function EmptyState({ icon, title, description, action }: { icon: ReactNode; title: string; description: string; action?: { label: string; href?: string; onClick?: () => void } }) {
  return <div className="grid min-h-36 place-items-center rounded-2xl border border-dashed border-white/10 bg-white/[.02] p-6 text-center"><div><div className="mx-auto mb-3 grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[.04] text-accent">{icon}</div><h3 className="text-sm font-semibold">{title}</h3><p className="mx-auto mt-1 max-w-md text-xs leading-5 text-white/50">{description}</p>{action?.href ? <Link href={action.href} className="mt-4 inline-flex rounded-xl border border-accent/40 bg-accent/10 px-3 py-2 text-xs text-accent">{action.label}</Link> : action && <button onClick={action.onClick} className="mt-4 rounded-xl border border-accent/40 bg-accent/10 px-3 py-2 text-xs text-accent">{action.label}</button>}</div></div>;
}


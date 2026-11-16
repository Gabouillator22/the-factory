"use client";
import { useEffect, useState } from "react";

export type GtaMenuOption = { id: string; label: string; value?: string; detail?: string; stats?: { label: string; value: number }[] };
export function GtaMenu({ title, options, selected, onSelect }: { title: string; options: GtaMenuOption[]; selected: string; onSelect: (option: GtaMenuOption) => void }) {
  const [index, setIndex] = useState(Math.max(0, options.findIndex((option) => option.id === selected)));
  useEffect(() => setIndex(Math.max(0, options.findIndex((option) => option.id === selected))), [selected, options]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!["ArrowDown", "ArrowUp", "Enter"].includes(event.key)) return;
      if (event.key === "Enter") { if (options[index]) onSelect(options[index]); return; }
      event.preventDefault(); setIndex((current) => (current + (event.key === "ArrowDown" ? 1 : options.length - 1)) % Math.max(1, options.length));
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, [index, onSelect, options]);
  const item = options[index];
  return <section className="lifesium-customs-menu" aria-label={title}><header><h2>{title}</h2></header><div className="lifesium-customs-layout"><div role="listbox">{options.map((option, row) => <button role="option" aria-selected={row === index} className={row === index ? "selected" : ""} key={option.id} onMouseEnter={() => setIndex(row)} onClick={() => { setIndex(row); onSelect(option); }}><span>{option.label}</span><span>{option.value}</span></button>)}</div>{item && <aside><h3>{item.label}</h3><p>{item.detail}</p>{item.stats?.map((stat) => <div className="lifesium-stat" key={stat.label}><span>{stat.label}</span><i><b style={{ width: `${Math.max(0, Math.min(100, stat.value))}%` }}/></i></div>)}</aside>}</div></section>;
}

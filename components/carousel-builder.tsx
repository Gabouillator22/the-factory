"use client";
import { Select } from './ui/select'; import ViewportBackdrop from "./viewport-backdrop";
import { useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import { DndContext, closestCenter, DragEndEvent } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GlassCard, Skeleton, EmptyState } from "./ui";
import { useRouter } from "next/navigation";
const fetcher = (u: string) => fetch(u).then((r) => r.json());
export function CarouselList() {
  const router = useRouter();
  const { data, mutate } = useSWR("/api/carousels", fetcher);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [archetype, setArchetype] = useState("System");
  if (!data) return <Skeleton />;
  async function create() {
    const r = await fetch("/api/carousels", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: title.trim() || "New carousel",
        archetype,
      }),
    });
    const c = await r.json();
    if (!r.ok) return;
    mutate();
    router.push(`/carrousels/${c.id}`);
  }
  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">CAROUSEL STUDIO</p>
          <h1>Carousels</h1>
        </div>
        <button className="button primary" onClick={() => router.push('/carrousels/new')}>
          ＋ New carousel
        </button>
      </div>
      {data.length ? (
        <div className="cards-grid">
          {data.map((c: any) => (
            <Link
              href={`/carrousels/${c.id}/studio`}
              className="glass-card"
              key={c.id}
            >
              <div className="carousel-thumb">
                {c.slides[0]?.headline || "No slides yet"}
              </div>
              <h2>{c.title}</h2>
              <p className="muted">
                {c.archetype || "—"} · {c._count.slides} slides
              </p>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState title="No carousels yet" />
      )}
      {open && (
        <ViewportBackdrop
          className="modal-backdrop"
          onClick={() => setOpen(false)}
        >
          <div
            className="modal glass-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="section-head">
              <div>
                <p className="eyebrow">CAROUSEL STUDIO</p>
                <h2>New carousel</h2>
              </div>
              <button
                className="icon-button"
                onClick={() => setOpen(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <label className="eyebrow">
              TITLE
              <input
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="The idea worth saving"
              />
            </label>
            <label className="eyebrow">
              ARCHETYPE
              <Select
                value={archetype}
                onChange={(e) => setArchetype(e.target.value)}
              >
                {[
                  "System",
                  "Formula",
                  "Teardown",
                  "Vault",
                  "Template",
                  "Confession",
                ].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </Select>
            </label>
            <div className="top-actions">
              <button className="button" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button className="button primary" onClick={() => void create()}>
                Create carousel
              </button>
            </div>
          </div>
        </ViewportBackdrop>
      )}
    </>
  );
}
function SortableSlide({
  slide,
  onSave,
  onDelete,
  onGenerate,
}: {
  slide: any;
  onSave: (v: any) => void;
  onDelete: () => void;
  onGenerate: () => Promise<void>;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: slide.id });
  const [generating, setGenerating] = useState(false);
  async function generate() {
    setGenerating(true);
    try {
      await onGenerate();
    } finally {
      setGenerating(false);
    }
  }
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="glass-card slide-editor"
    >
      <button className="drag-handle" {...attributes} {...listeners}>
        ⠿
      </button>
      <input
        aria-label="Slide headline"
        defaultValue={slide.headline || ""}
        onBlur={(e) => onSave({ headline: e.target.value })}
      />
      <textarea
        aria-label="Slide body"
        defaultValue={slide.body || ""}
        onBlur={(e) => onSave({ body: e.target.value })}
      />
      <div className="slide-footer">
        <span className="eyebrow">{slide.beat || "slide"}</span>
        <div className="top-actions">
          <button
            className="button"
            disabled={generating}
            onClick={() => void generate()}
          >
            {generating ? "Generating…" : "Generate slide"}
          </button>
          <button className="button" onClick={onDelete}>
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
export function CarouselBuilder({ id }: { id: string }) {
  const { data, mutate } = useSWR(`/api/carousels/${id}`, fetcher);
  const [message, setMessage] = useState("");
  if (!data) return <Skeleton />;
  async function save(slideId: string, values: any) {
    await fetch(`/api/carousels/${id}/slides`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slideId, ...values }),
    });
    mutate();
  }
  async function reorder(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const old = data.slides.findIndex((s: any) => s.id === e.active.id),
      next = data.slides.findIndex((s: any) => s.id === e.over?.id),
      slides = arrayMove(data.slides, old, next).map((s: any, i: number) => ({
        ...s,
        position: i,
      }));
    await fetch(`/api/carousels/${id}/slides`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slides }),
    });
    mutate();
  }
  async function generate() {
    setMessage("Generation in progress…");
    const r = await fetch("/api/agents/carousel-writer", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ carouselId: id }),
    });
    const j = await r.json();
    setMessage(j.error || `${j.slides?.length || 0} slides generated`);
    mutate();
  }
  async function generateSlide(slideId: string) {
    const r = await fetch("/api/agents/carousel-slide-writer", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ carouselId: id, slideId }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || "Slide generation failed");
    mutate();
  }
  function exportMd() {
    const text = `# ${data.title}\n\n${data.slides.map((s: any, i: number) => `## ${i + 1}. ${s.headline}\n\n${s.body}\n`).join("\n")}`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
    a.download = `${(data.title || "carousel").replace(/\s+/g, "-").toLowerCase()}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  }
  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">CAROUSEL BUILDER · {data.archetype}</p>
          <h1>{data.title}</h1>
        </div>
        <div className="top-actions">
          <button className="button" onClick={exportMd}>
            Export as text
          </button>
          <button className="button primary" onClick={generate}>
            ✦ Generate with AI
          </button>
        </div>
      </div>
      {message && <p className="muted">{message}</p>}
      <DndContext collisionDetection={closestCenter} onDragEnd={reorder}>
        <SortableContext
          items={data.slides.map((s: any) => s.id)}
          strategy={verticalListSortingStrategy}
        >
          {data.slides.map((s: any) => (
            <SortableSlide
              key={`${s.id}-${s.headline || ""}-${s.body || ""}`}
              slide={s}
              onSave={(v) => save(s.id, v)}
              onGenerate={() => generateSlide(s.id)}
              onDelete={async () => {
                await fetch(`/api/carousels/${id}/slides?slideId=${s.id}`, {
                  method: "DELETE",
                });
                mutate();
              }}
            />
          ))}
        </SortableContext>
      </DndContext>
      <button
        className="button"
        onClick={async () => {
          await fetch(`/api/carousels/${id}/slides`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({}),
          });
          mutate();
        }}
      >
        ＋ Add slide
      </button>
    </>
  );
}

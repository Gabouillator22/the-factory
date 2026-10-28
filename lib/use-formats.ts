"use client";
import useSWR from "swr";
import { agentForKind } from "./format-kinds";

export type FormatOption = { id: string; platform: string; slug: string; label: string; kind: string };
const fetcher = (url: string) => fetch(url).then((r) => r.json());

// Single source of truth for format lists in the UI: reads /api/formats (rows managed in Settings >
// Production goals), so adding or removing a format updates every picker, filter, chart and goal grid.
export function useFormats() {
  const { data, mutate } = useSWR<{ formats: FormatOption[]; map: Record<string, FormatOption[]> }>("/api/formats", fetcher, { revalidateOnFocus: true });
  const formats = data?.formats || [];
  const map = data?.map || {};
  const forPlatform = (platform: string) => (platform ? map[platform] || [] : formats);
  return {
    ready: Boolean(data), formats, map, reload: mutate,
    forPlatform,
    // [{ value, label }] for pickers. Without a platform every slug appears once.
    options: (platform: string) => { const seen = new Set<string>(); return forPlatform(platform).filter((f) => (seen.has(f.slug) ? false : (seen.add(f.slug), true))).map((f) => ({ value: f.slug, label: f.label })); },
    // Label for a slug, preferring the given platform (the same slug can be labelled differently per platform).
    labelOf: (platform: string, slug: string) => (map[platform] || []).find((f) => f.slug === slug)?.label || formats.find((f) => f.slug === slug)?.label || slug.replace(/_/g, " "),
    kindOf: (platform: string, slug: string) => (map[platform] || []).find((f) => f.slug === slug)?.kind || "reel",
    agentFor: (platform: string, slug: string) => agentForKind((map[platform] || []).find((f) => f.slug === slug)?.kind || "reel", platform),
  };
}

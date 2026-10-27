"use client";
import useSWR from "swr";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { Search, Users } from "lucide-react";
import { Breadcrumbs } from "./ui/breadcrumbs";
import { EmptyState, Skeleton } from "./ui";
const fetcher = (u: string) => fetch(u).then((r) => r.json());
export default function CompetitorsList() {
  const search = useSearchParams(),
    router = useRouter(),
    q = search.get("q") || "";
  const { data } = useSWR(
    `/api/competitors?q=${encodeURIComponent(q)}`,
    fetcher,
  );
  if (!data) return <Skeleton />;
  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Cockpit", href: "/" },
          { label: "Research", href: "/competitors" },
          { label: "Competitors" },
        ]}
      />
      <div className="page-head">
        <div>
          <p className="eyebrow">CREATOR INTELLIGENCE</p>
          <h1>Tracked competitors</h1>
          <p className="muted">Creators and their performance signals.</p>
        </div>
        <div className="filter-search">
          <Search size={15} />
          <input
            value={q}
            onChange={(e) =>
              router.replace(
                `/veille/competitors?q=${encodeURIComponent(e.target.value)}`,
              )
            }
            placeholder="Search…"
          />
        </div>
      </div>
      {!data.length ? (
        <EmptyState title="No competitors found" />
      ) : (
        <div className="cards-grid">
          {data.map((c: any) => (
            <Link
              href={`/veille/competitors/${c.id}`}
              className="glass-card creator-card"
              key={c.id}
            >
              <div className="section-head">
                <div>
                  <h2>{c.name || "Unknown creator"}</h2>
                  <span className="muted">{c.handle || "No handle"}</span>
                </div>
                <Users size={18} />
              </div>
              <div className="creator-stats">
                <span>
                  <b>{c.postCount}</b> posts
                </span>
                <span>
                  <b>{c.averageViews.toLocaleString("en-US")}</b> average views
                </span>
                <span>
                  <b>{c.totalViews.toLocaleString("en-US")}</b> total views
                </span>
              </div>
              <div className="sparkline">
                {c.sparkline.map((v: number, i: number) => (
                  <i
                    key={i}
                    style={{
                      height: `${Math.max(8, Math.min(100, (v / Math.max(...c.sparkline, 1)) * 100))}%`,
                    }}
                  />
                ))}
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

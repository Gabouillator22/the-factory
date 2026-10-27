import Link from "next/link";
import { FactoryShell } from "../../../components/factory-shell";
import { getPrisma } from "../../../lib/prisma";
import { HookEngine, Waterfall } from "../../../components/agent-dialogs";
import { Breadcrumbs } from "../../../components/breadcrumbs";
import ScriptStudio from "../../../components/script-studio";
import { RelatedPanel } from "../../../components/related-panel";
import { displayTitle } from "../../../lib/display";
import PieceControls from "../../../components/piece-controls";
import AiFieldsPanel from "../../../components/ai-fields-panel";
import PromotePillarButton from "../../../components/promote-pillar-button";
import ContentBriefEditor from "../../../components/content-brief-editor";
import SourcePreview from "../../../components/source-preview";
import WorkflowProgress, {
  contentWorkflowIndex,
} from "../../../components/workflow-progress";
import NextActionCard from "../../../components/next-action-card";

export default async function Page({ params }: { params: { id: string } }) {
  const db = getPrisma();
  const p = await db.piece.findUnique({
    where: { id: params.id },
    include: {
      scripts: { orderBy: { version: "desc" } },
      notes: true,
      links: true,
      pillar: true,
      idea: { include: { sourceScraped: true } },
      sourceScraped: true,
      hook: true,
      cta: { include: { resource: true } },
      structure: true,
      carousels: { include: { slides: { orderBy: { position: "asc" } } } },
      promotedPillars: true,
    },
  });
  if (!p)
    return (
      <FactoryShell>
        <div className="empty">
          <h2>Content not found</h2>
        </div>
      </FactoryShell>
    );
  const siblings = p.parentPieceId
    ? await db.piece.findMany({
        where: { parentPieceId: p.parentPieceId, id: { not: p.id } },
        take: 8,
      })
    : [];
  const children = await db.piece.findMany({
    where: { parentPieceId: p.id },
    take: 8,
  });
  const related = [
    ...(p.idea
      ? [
          {
            type: "idea",
            title: displayTitle(p.idea),
            href: `/piliers/${p.idea.id}`,
            meta: "Source pillar",
          },
        ]
      : []),
    ...(p.pillar
      ? [
          {
            type: "pillar",
            title: p.pillar.title,
            href: "/themes",
            meta: "Theme",
          },
        ]
      : []),
    ...siblings.map((x) => ({
      type: "piece",
      title: displayTitle(x),
      href: `/contenu/${x.id}`,
      meta: "Sibling content",
    })),
    ...children.map((x) => ({
      type: "piece",
      title: displayTitle(x),
      href: `/contenu/${x.id}`,
      meta: "Derived content",
    })),
  ];
  const latest = p.scripts[0];
  const source = p.sourceScraped || p.idea?.sourceScraped;
  const hasBrief = Boolean(
    p.angle || p.who || p.pain || p.why || p.idea?.angle || p.idea?.rawText,
  );
  const workflowIndex = contentWorkflowIndex(
    p.status,
    hasBrief,
    Boolean(latest?.body),
  );
  const nextAction = !hasBrief
    ? {
        title: "Define the content angle",
        description:
          "Clarify the angle, audience, pain and reason before asking AI to write.",
        href: "#content-brief",
        label: "Complete brief",
      }
    : !latest?.body
      ? {
          title: "Build the first script",
          description:
            "Choose a hook and generate a draft you can review and edit.",
          href: "#script-workspace",
          label: "Open script workspace",
        }
      : ["scripted", "backlog", "idea"].includes(p.status)
        ? {
            title: "Review and validate the script",
            description:
              "Edit the draft, then move its status forward when it is ready to shoot.",
            href: "#content-details",
            label: "Review status",
          }
        : ["script_validated", "to_shoot"].includes(p.status)
          ? {
              title: "Prepare the shoot",
              description:
                "Open shoot mode for the teleprompter and production checklist.",
              href: "/production/shoot",
              label: "Open shoot mode",
            }
          : {
              title: "Continue production",
              description: "Track this content in the production pipeline.",
              href: `/production/pipeline?platform=${p.platform[0] || ""}`,
              label: "Open pipeline",
            };
  return (
    <FactoryShell>
      <Breadcrumbs
        items={[
          { label: "Production", href: "/production" },
          { label: "Pipeline", href: "/production/pipeline" },
          { label: displayTitle(p) },
        ]}
      />
      <div className="page-head">
        <div>
          <p className="eyebrow">CONTENT · {p.status}</p>
          <h1>{displayTitle(p)}</h1>
          <p className="muted">
            {p.platform.join(" · ")} · {p.format}
          </p>
        </div>
        <div className="top-actions">
          <HookEngine pieceId={p.id} />
          <Waterfall sourceType="piece" sourceId={p.id} />
        </div>
      </div>
      <WorkflowProgress current={workflowIndex} />
      <NextActionCard {...nextAction} />
      <div className="detail-grid">
        <div>
          <section className="glass-card" id="content-details">
            <p className="eyebrow">CONTENT DETAILS</p>
            <PieceControls
              pieceId={p.id}
              platform={p.platform}
              format={p.format}
              status={p.status}
            />
            <div className="metric-grid">
              <div>
                <small>Duration</small>
                <strong>{p.durationSec ? `${p.durationSec}s` : "—"}</strong>
              </div>
              <div>
                <small>Theme</small>
                <strong>{p.pillar?.title || "Not linked"}</strong>
              </div>
              <div>
                <small>Pillar</small>
                <strong>
                  {p.idea ? (
                    <Link href={`/pillars/${p.idea.id}`}>Open pillar</Link>
                  ) : (
                    "Not linked"
                  )}
                </strong>
              </div>
              <div>
                <small>Scheduled</small>
                <strong>
                  {p.plannedPublishAt
                    ? new Date(p.plannedPublishAt).toLocaleDateString("en-US")
                    : "—"}
                </strong>
              </div>
            </div>
          </section>
          <ContentBriefEditor
            id={p.id}
            values={{
              angle: p.angle,
              who: p.who,
              pain: p.pain,
              why: p.why,
              notesText: p.notesText,
            }}
            inherited={{
              angle: p.idea?.angle || p.idea?.coreBelief || null,
              who: p.idea?.who || null,
              pain: p.idea?.pain || null,
              why: p.idea?.why || null,
              notesText: null,
            }}
            idea={p.idea?.rawText || null}
          />
          <ScriptStudio
            pieceId={p.id}
            platform={p.platform[0] || "instagram"}
            format={p.format}
            initialHook={p.hook?.text || p.hookText}
            initialScript={latest?.body || null}
            initialHookId={p.hookId}
            initialCtaId={p.ctaId}
            initialStructureId={p.structureId}
            initialScriptId={latest?.id}
            initialFlags={latest?.flags || []}
          />
          <AiFieldsPanel entity="piece" entityId={p.id} />
        </div>
        <div>
          <RelatedPanel items={related} />
          {source && (
            <SourcePreview
              url={source.url}
              title={displayTitle(source)}
              postId={source.id}
            />
          )}
          <section className="glass-card">
            <p className="eyebrow">MORE ACTIONS</p>
            <p className="muted">
              Secondary actions for recycling and published content.
            </p>
            <div className="action-stack">
              <PromotePillarButton pieceId={p.id} />
              {p.postUrl && (
                <a
                  href={p.postUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="button"
                >
                  View published post
                </a>
              )}
            </div>
          </section>
        </div>
      </div>
    </FactoryShell>
  );
}

import Link from "next/link";
import { FactoryShell } from "../../../components/factory-shell";
import { getPrisma } from "../../../lib/prisma";
import { HookEngine, Waterfall } from "../../../components/agent-dialogs";
import { Breadcrumbs } from "../../../components/breadcrumbs";
import StagedContentStudio from "../../../components/staged-content-studio";
import { RelatedPanel } from "../../../components/related-panel";
import { displayTitle } from "../../../lib/display";
import PieceControls from "../../../components/piece-controls";
import PromotePillarButton from "../../../components/promote-pillar-button";
import ContentBriefEditor from "../../../components/content-brief-editor";
import PieceTitleEditor from "../../../components/piece-title-editor";
import WorkflowProgress, {
  contentStatusLabel,
  contentWorkflowIndex,
} from "../../../components/workflow-progress";
import NextActionCard from "../../../components/next-action-card";
import MoreActionsMenu from "../../../components/more-actions-menu";
import ProductionChecklist from "../../../components/production-checklist";
import ProductionSchedule from "../../../components/production-schedule";
import OpenCarouselStudio from "../../../components/open-carousel-studio";
import ValidateIdeaButton from "../../../components/validate-idea-button";

export default async function Page({ params }: { params: { id: string } }) {
  const db = getPrisma();
  const p = await db.piece.findFirst({
    where: { id: params.id, deletedAt: null },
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
            href: `/pillars/${p.pillar.id}`,
            meta: "Pillar",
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
  const latestScript = p.scripts.find((script: any) => script.body);
  const pillarId = p.pillar?.id || null;
  const hasBrief = Boolean(
    p.angle || p.who || p.pain || p.why || p.idea?.angle || p.idea?.rawText,
  );
  const workflowIndex = contentWorkflowIndex(p.status);
  const nextAction = p.status === "idea"
    ? {
        title: "Validate this idea",
        description: "Shape the angle, then validate it when you want it in production. Validated ideas can be filtered in the pipeline.",
        href: "#content-details",
        label: "Validate idea",
      }
    : !hasBrief
    ? {
        title: "Define the content angle",
        description:
          "Clarify the angle, audience, pain and reason before asking AI to write.",
        href: "#content-brief",
        label: "Complete brief",
      }
    : !latestScript?.body
      ? {
          title: "Build the first script",
          description:
            "Choose a hook and generate a draft you can review and edit.",
          href: "#script-workspace",
          label: "Open script workspace",
        }
      : ["writing", "scripted"].includes(p.status)
        ? {
            title: "Review and validate the script",
            description:
              "Edit the draft, then move its status forward when it is ready to shoot.",
            href: "#content-details",
            label: "Review status",
          }
        : ["script_approved", "ready_to_shoot"].includes(p.status)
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
          <p className="eyebrow">CONTENT · {contentStatusLabel(p.status)}</p>
          <PieceTitleEditor id={p.id} initialTitle={displayTitle(p)} />
          <p className="muted">
            {p.platform.join(" · ")} · {p.format}
          </p>
          <div className="piece-stage-chips" aria-label="Content stages">
            <span className={(p as any).coreIdea ? "complete" : ""}>Idea</span>
            <span className={(p as any).hookCandidatesJson?.length || p.hookText ? "complete" : ""}>Hooks</span>
            <span className={p.ctaText ? "complete" : ""}>CTA</span>
            <span className={latestScript?.body ? "complete" : ""}>Script</span>
          </div>
        </div>
        <div className="top-actions">
          <MoreActionsMenu entity="piece" id={p.id} returnHref="/content" label="Content" />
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
                  {p.pillar ? (
                    <Link href={`/pillars/${p.pillar.id}`}>Open pillar</Link>
                  ) : (
                    "Not linked"
                  )}
                </strong>
              </div>
            </div>
            <div style={{ marginTop: 14 }}><ValidateIdeaButton pieceId={p.id} status={p.status} /></div>
            {String(p.format).startsWith("carousel") && (
              <div style={{ marginTop: 14 }}>
                <OpenCarouselStudio pieceId={p.id} />
              </div>
            )}
            <ProductionSchedule
              pieceId={p.id}
              productionDate={p.productionDate}
              plannedPublishAt={p.plannedPublishAt}
            />
          </section>
          <ProductionChecklist pieceId={p.id} />
          <ContentBriefEditor
            id={p.id}
            values={{
              angle: p.angle,
              who: p.who,
              pain: p.pain,
              why: p.why,
              resolution: p.resolution,
              notesText: p.notesText,
            }}
            inherited={{
              angle: p.idea?.angle || p.idea?.coreBelief || p.pillar?.angle || null,
              who: p.idea?.who || null,
              pain: p.idea?.pain || null,
              why: p.idea?.why || null,
              resolution: null,
              notesText: null,
            }}
            idea={p.idea?.rawText || p.pillar?.beliefStatement || null}
            pillarId={p.pillar?.id || null}
            hasPillarEnrichment={Boolean(p.pillar?.enrichedAt)}
          />
          <StagedContentStudio
            pieceId={p.id}
            platform={p.platform[0] || "instagram"}
            format={p.format}
            initialCoreIdea={(p as any).coreIdea}
            initialCoreIdeaVersion={(p as any).coreIdeaVersion || 0}
            initialHooksIdeaVersion={(p as any).hooksIdeaVersion}
            initialScript={latestScript?.body || undefined}
            initialCtaText={p.ctaText || undefined}
            initialResolution={p.resolution || undefined}
            initialStructureId={p.structureId || undefined}
            initialScriptId={latestScript?.id}
            initialScriptIdeaVersion={latestScript?.basedOnIdeaVersion}
            initialFlags={latestScript?.flags || []}
            initialHookCandidates={(p as any).hookCandidatesJson || []}
          />
        </div>
        <div>
          <RelatedPanel items={related} />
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

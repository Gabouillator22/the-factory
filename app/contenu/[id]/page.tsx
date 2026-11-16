import { FactoryShell } from "../../../components/factory-shell";
import { getPrisma } from "../../../lib/prisma";
import { Breadcrumbs } from "../../../components/breadcrumbs";
import HooksPanel from "../../../components/hooks-panel";
import FramePanel from "../../../components/frame-panel";
import CtaPanel from "../../../components/cta-panel";
import ScriptStudio from "../../../components/script-studio";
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
import MoreActionsMenu from "../../../components/more-actions-menu";
import ProductionChecklist from "../../../components/production-checklist";
import ProductionSchedule from "../../../components/production-schedule";
import OpenCarouselStudio from "../../../components/open-carousel-studio";
import ValidateIdeaButton from "../../../components/validate-idea-button";
import InfoHint from "../../../components/ui/info-hint";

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
  const workflowIndex = contentWorkflowIndex(p.status);
  const showProductionChecklist = [
    "ready_to_shoot",
    "shot",
    "ready_to_edit",
    "editing",
    "ready_to_post",
    "posted",
  ].includes(p.status);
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
        </div>
      </div>
      <WorkflowProgress current={workflowIndex} />
      <div className="detail-grid content-detail-grid">
        <div>
          <section className="glass" id="content-details">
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
                <small>Pillar</small>
                <strong>{p.pillar?.title || "Not linked"}</strong>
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
          {showProductionChecklist && <ProductionChecklist pieceId={p.id} />}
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
          <HooksPanel pieceId={p.id} initialHookId={p.hookId} initialHookCandidates={(p as any).hookCandidatesJson || []} />
          <FramePanel pieceId={p.id} initialIdea={(p as any).coreIdea} initialStructureId={p.structureId || ""} />
          <CtaPanel pieceId={p.id} initialCta={p.cta as any} initialCtaText={p.ctaText || ""} />
          <ScriptStudio
            pieceId={p.id}
            platform={p.platform[0] || "instagram"}
            format={p.format}
            initialScript={latestScript?.body || null}
            initialCtaId={p.ctaId}
            initialStructureId={p.structureId}
            initialScriptId={latestScript?.id}
            initialFlags={latestScript?.flags || []}
          />
        </div>
        <div>
          <RelatedPanel items={related} />
          <section className="glass">
            <p className="eyebrow">MORE ACTIONS</p>
            <div className="more-actions-hint"><InfoHint>Secondary actions for recycling and published content.</InfoHint></div>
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


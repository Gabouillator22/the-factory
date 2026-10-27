import { FactoryShell } from '../../../components/factory-shell';
import { Breadcrumbs } from '../../../components/breadcrumbs';
import { getPrisma } from '../../../lib/prisma';
import ScrapedDetailActions from '../../../components/scraped-detail-actions';
import ScrapedAnalysisPanel from '../../../components/scraped-analysis-panel';
import SourcePreview from '../../../components/source-preview';
import { displayTitle } from '../../../lib/display';
import MoreActionsMenu from '../../../components/more-actions-menu';

export const dynamic = 'force-dynamic';
export default async function Page({params}:{params:{id:string}}) {
  const db = getPrisma();
  const post=await db.scrapedPost.findFirst({where:{id:params.id,deletedAt:null},include:{competitor:true,transcript:true,ideas:{where:{deletedAt:null},select:{id:true,title:true}}}});
  if(!post)return <FactoryShell><div className="empty"><h2>Scraped content not found</h2></div></FactoryShell>;
  const number=(value:number|null)=>value == null ? 'Not available' : value.toLocaleString('en-US');
  const analysis = post.aiAnalysis && typeof post.aiAnalysis === 'object' ? post.aiAnalysis as Record<string, unknown> : null;
  const pillars = await db.pillar.findMany({where:{originScrapedId:post.id,deletedAt:null},select:{id:true,title:true}});
  return <FactoryShell><Breadcrumbs items={[{label:'Cockpit',href:'/'},{label:'Scraping',href:'/research'},{label:displayTitle(post)}]}/>
    <div className="page-head"><div><p className="eyebrow">SCRAPED CONTENT · {post.platform}</p><h1>{displayTitle(post)}</h1><p className="muted">{post.competitor?.name || 'Unknown creator'} · {post.publishedAt ? new Date(post.publishedAt).toLocaleString('en-US') : 'Publication date unknown'}</p></div><div className="top-actions"><MoreActionsMenu entity="scraped" id={post.id} returnHref="/research" label="Scraped post" /></div></div>
    <div className="detail-grid"><div><section className="glass-card"><p className="eyebrow">POST DETAILS</p><h2>Caption and analysis</h2><p className="detail-copy">{post.summary || 'No caption or summary imported.'}</p><div className="detail-stack"><p><b>Reusable angle:</b> {post.reusableAngle || 'Not analyzed'}</p><p><b>Views:</b> {number(post.views)}</p><p><b>Likes:</b> {number(post.likes)}</p><p><b>Comments:</b> {number(post.comments)}</p></div></section>
      <ScrapedAnalysisPanel postId={post.id} initialAnalysis={analysis as any} analyzedAt={post.aiAnalyzedAt?.toISOString() || null} hasTranscript={Boolean(post.transcript?.text?.trim())} />
      <section className="glass-card" id="transcript"><p className="eyebrow">TRANSCRIPT</p><h2>{post.transcript?.text?.trim() ? 'Transcript' : 'Transcript not available'}</h2><p className="detail-copy">{post.transcript?.text?.trim() || 'No transcript is linked to this post yet.'}</p>{post.transcript?.summary && <p className="muted">{post.transcript.summary}</p>}<ScrapedDetailActions id={post.id} defaultTitle={String(analysis?.title || `The setup decisions that make ${post.platform} content more useful`)} analyzed={Boolean(analysis)} /></section></div>
      <SourcePreview url={post.url} title={displayTitle(post)} postId={post.id} pillars={pillars}/>
    </div></FactoryShell>;
}

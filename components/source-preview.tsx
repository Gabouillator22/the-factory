import Link from 'next/link';
import EmbeddedSourcePlayer from './embedded-source-player';

// Only embed URLs constructed from trusted platform hosts and validated IDs.
function sourceUrls(raw: string | null) {
  if (!raw) return { original: null, embed: null };
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return { original: null, embed: null };
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    let embed: string | null = null;
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be' || host === 'youtube-nocookie.com') {
      const parts = url.pathname.split('/').filter(Boolean);
      const id = host === 'youtu.be' ? parts[0] : (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') ? parts[1] : url.searchParams.get('v');
      if (id && /^[\w-]{11}$/.test(id)) embed = `https://www.youtube-nocookie.com/embed/${id}`;
    } else if (host === 'instagram.com' || host === 'm.instagram.com') {
      const parts = url.pathname.split('/').filter(Boolean);
      const index = ['p','reel','reels','tv'].includes(parts[0]) ? 0 : 1;
      if (['p','reel','reels','tv'].includes(parts[index]) && /^[\w-]+$/.test(parts[index + 1] || '')) {
        embed = `https://www.instagram.com/${parts[index] === 'reels' ? 'reel' : parts[index]}/${parts[index + 1]}/embed/?hidecaption=true`;
      }
    }
    return { original: url.href, embed };
  } catch { return { original: null, embed: null }; }
}

export default function SourcePreview({ url, title, postId, pillars = [] }: {url:string|null; title?:string|null; postId?:string; pillars?:{id:string;title:string}[]}) {
  const {original, embed}=sourceUrls(url);
  return <section className="glass-card source-preview"><p className="eyebrow">ORIGINAL CONTENT</p>
    {embed ? <EmbeddedSourcePlayer key={embed} src={embed} title={`Preview: ${title || 'source post'}`} instagram={embed.startsWith('https://www.instagram.com/')} reel={embed.includes('/reel/') || embed.includes('/tv/')}/> : <p className="muted">{original ? 'An embedded preview is not available for this link.' : 'No valid original link was imported for this post.'}</p>}
    <div className="action-stack">{original && <a className="button" href={original} target="_blank" rel="noopener noreferrer">Open original ↗</a>}{postId && <Link className="button" href={`/research/posts/${postId}`}>Open source details →</Link>}</div>
    <section className="linked-pillars"><div className="section-head"><div><p className="eyebrow">LINKED PILLARS</p><h2>{pillars.length ? `${pillars.length} pillar${pillars.length === 1 ? '' : 's'}` : 'No pillar yet'}</h2></div></div>{pillars.length ? pillars.map((pillar) => <Link className="related-card" href={`/pillars/${pillar.id}`} key={pillar.id}><span><strong>{pillar.title}</strong><small>Open pillar and create content</small></span><span>↗</span></Link>) : <p className="muted">Create a rewritten pillar from this post to make it available here.</p>}</section>
  </section>;
}

'use client';

export default function EmbeddedSourcePlayer({src,title,instagram,reel}: {src:string;title:string;instagram:boolean;reel:boolean}) {
  const iframe=<iframe src={src} title={title} loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" scrolling="no"/>;
  return instagram ? <div className={`instagram-media-window ${reel ? 'instagram-media-reel' : 'instagram-media-post'}`}>{iframe}</div> : iframe;
}

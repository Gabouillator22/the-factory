import Link from "next/link";
import { CastFace } from "./cast-face";

export function PosterCard({ title, imageUrl, giverKey, xp, href, detail }: { title: string; imageUrl?: string | null; giverKey: string; xp: number; href?: string; detail?: string }) {
  const body = <><div className="lifesium-poster-image" style={imageUrl ? { backgroundImage: `linear-gradient(0deg,rgba(0,0,0,.94),transparent 72%),url(${imageUrl})` } : undefined}/><div className="lifesium-poster-copy"><div className="lifesium-poster-giver"><CastFace keyName={giverKey} size={44}/><span>{giverKey}</span></div><h3>{title}</h3>{detail && <p>{detail}</p>}<b>+{xp} XP</b></div></>;
  return href ? <Link href={href} className="lifesium-poster">{body}</Link> : <article className="lifesium-poster">{body}</article>;
}

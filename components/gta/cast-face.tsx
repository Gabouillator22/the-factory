"use client";
import { useState } from "react";
import Image from "next/image";

export function CastFace({ keyName, size = 44, className = "", alt = "" }: { keyName?: string | null; size?: number; className?: string; alt?: string }) {
  const key = (keyName || "player").toLowerCase().replace(/[^a-z0-9_-]/g, "");
  const ext = "jpg";
  const [failed, setFailed] = useState(false);
  return <span className={`gta-cast-face ${className}`} style={{ width: size, height: size }} aria-label={alt || undefined}>
    {!failed ? <Image src={`/cast/${key}-face.${ext}`} alt={alt} width={size} height={size} sizes={`${size}px`} onError={() => setFailed(true)} /> : <i className="character-silhouette" aria-hidden="true"/>}
  </span>;
}

export function CastTile({ keyName, name, subtitle, className = "" }: { keyName: string; name: string; subtitle?: string; className?: string }) {
  const key = keyName.toLowerCase().replace(/[^a-z0-9_-]/g, "");
  const ext = "jpg";
  const [failed, setFailed] = useState(false);
  return <article className={`gta-cast-tile ${className}`}>
    {!failed && <Image className="gta-cast-tile-art" src={`/cast/${key}.${ext}`} alt="" width={640} height={800} sizes="(max-width: 640px) 44vw, 240px" onError={() => setFailed(true)} />}
    {failed && <CastFace keyName={key} size={80} className="gta-cast-tile-fallback" />}
    <div><h3>{name}</h3>{subtitle && <p>{subtitle}</p>}</div>
  </article>;
}

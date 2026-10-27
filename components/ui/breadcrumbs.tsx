import Link from 'next/link'; import { ChevronRight } from 'lucide-react';
export function Breadcrumbs({items}:{items:{label:string;href?:string}[]}){return <nav className="breadcrumbs">{items.map((x,i)=><span className="crumb" key={`${x.label}-${i}`}>{i>0&&<ChevronRight size={13}/>} {x.href?<Link href={x.href}>{x.label}</Link>:<strong>{x.label}</strong>}</span>)}</nav>}

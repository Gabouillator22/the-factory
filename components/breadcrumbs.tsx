import Link from 'next/link';
export function Breadcrumbs({items}:{items:{label:string;href?:string}[]}){return <nav className="breadcrumbs" aria-label="Breadcrumb">{items.map((item,i)=><span key={`${item.label}-${i}`}>{i>0&&<b>/</b>}{item.href?<Link href={item.href}>{item.label}</Link>:<strong>{item.label}</strong>}</span>)}</nav>}

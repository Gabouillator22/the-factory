'use client';
import { cn } from "../utils";
export function MetricCard({icon:Icon,label,value,className=""}:{icon:any;label:string;value:any;className?:string}){return <article className={cn("glass tremor-metric",className)}><div className="metric-icon"><Icon size={17}/></div><span className="label">{label}</span><strong className="mt-2 block text-2xl">{value}</strong></article>}


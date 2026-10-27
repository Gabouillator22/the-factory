'use client'; import { Card,Metric,Text } from '@tremor/react';
export function MetricCard({icon:Icon,label,value,className=''}:{icon:any;label:string;value:any;className?:string}){return <Card className={`tremor-metric ${className}`}><div className="metric-icon"><Icon size={17}/></div><Text>{label}</Text><Metric>{value}</Metric></Card>}

import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './utils';
export const buttonVariants=cva('button',{variants:{variant:{default:'',primary:'primary',ghost:'ghost',destructive:'destructive'},size:{sm:'button-sm',md:'button-md',lg:'button-lg'}},defaultVariants:{variant:'default',size:'md'}});
export function Button({className,variant,size,...props}:React.ButtonHTMLAttributes<HTMLButtonElement>&VariantProps<typeof buttonVariants>){return <button className={cn(buttonVariants({variant,size}),className)} {...props}/>}
export function GlassCard({children,className='' }:{children:React.ReactNode;className?:string}){return <article className={`glass-card ${className}`}>{children}</article>}
export function Skeleton(){return <div className="skeleton glass-card"/>}
export function EmptyState({title='Nothing here yet',message='Data will appear here when available.'}:{title?:string;message?:string}){return <div className="empty"><div className="empty-icon">◌</div><h3>{title}</h3><p className="muted">{message}</p></div>}

'use client';
import { createPortal } from 'react-dom';
import type { HTMLAttributes, ReactNode } from 'react';

export default function ViewportBackdrop({children, ...props}: HTMLAttributes<HTMLDivElement> & {children:ReactNode}) {
  if (typeof document === 'undefined') return null;
  return createPortal(<div className="modal-backdrop" {...props}>{children}</div>, document.body);
}

export function ViewportPortal({children}: {children:ReactNode}) {
  if (typeof document === 'undefined') return null;
  return createPortal(children, document.body);
}

import { Suspense } from 'react';
import { FactoryShell } from '../../components/factory-shell';
import VeilleExplorer from '../../components/veille-explorer';

export default function Page() {
  return <FactoryShell><Suspense fallback={<div className="skeleton-block" />}><VeilleExplorer /></Suspense></FactoryShell>;
}

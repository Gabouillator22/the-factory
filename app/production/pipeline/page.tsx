import { Suspense } from 'react';
import { FactoryShell } from '../../../components/factory-shell';
import ProductionPipeline from '../../../components/production-pipeline';
export default function Page() { return <FactoryShell><Suspense fallback={<div className="skeleton-block"/>}><ProductionPipeline /></Suspense></FactoryShell>; }

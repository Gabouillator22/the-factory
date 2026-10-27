import { Suspense } from 'react';
import { FactoryShell } from '../../components/factory-shell';
import PlatformCommandCenter from '../../components/platform-command-center';
export default function Page() { return <FactoryShell><Suspense fallback={<div className="skeleton-block" />}><PlatformCommandCenter /></Suspense></FactoryShell>; }

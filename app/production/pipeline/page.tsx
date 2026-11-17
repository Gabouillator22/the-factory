import { Suspense } from 'react';

import ProductionPipeline from '../../../components/production-pipeline';
export default function Page() { return <><Suspense fallback={<div className="skeleton-block"/>}><ProductionPipeline /></Suspense></>; }

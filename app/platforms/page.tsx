import { Suspense } from 'react';

import PlatformCommandCenter from '../../components/platform-command-center';
export default function Page() { return <><Suspense fallback={<div className="skeleton-block" />}><PlatformCommandCenter /></Suspense></>; }

import { FactoryShell } from '../../../../components/factory-shell';
import PillarTree from '../../../../components/pillar-tree';
export default function Page({params}:{params:{id:string}}){return <FactoryShell><PillarTree id={params.id}/></FactoryShell>}

import {redirect} from 'next/navigation'; export default function Page({params}:{params:{id:string}}){redirect(`/piliers/${params.id}`)}

import {lookupSlab,type SlabReadiness} from '@/lib/slab-readiness';
import {SlabLookupError} from '@/lib/slab-reconciliation';
import {SlabReconciliation} from '@/components/slab-reconciliation';

export const metadata={title:'Slab Inventory Tool | Northside HQ'};
export const dynamic='force-dynamic';

export default async function SlabInventoryPage({searchParams}:{searchParams:Promise<{sku?:string|string[]}>}){
  const params=await searchParams;
  const sku=typeof params.sku==='string'?params.sku.trim().toUpperCase():'';
  let record:SlabReadiness|null=null;
  let error='';
  if(sku){
    try{record=await lookupSlab(sku);}
    catch(e){error=e instanceof SlabLookupError?e.message:'Verification is unavailable. Sign in or contact an administrator.';}
  }
  return <SlabReconciliation initialSku={sku} initialRecord={record} initialError={error}/>;
}

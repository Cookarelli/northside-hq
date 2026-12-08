import {lookupSlab} from '@/lib/slab-readiness';
import {SlabLookupError} from '@/lib/slab-reconciliation';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
export async function GET(request: Request) {
  try {
    const sku=new URL(request.url).searchParams.get('sku')??'';
    const record=await lookupSlab(sku,request);
    return Response.json({record},{headers});
  } catch(error) {
    if(error instanceof SlabLookupError) {
      const status={INVALID_SKU:400,CONFLICT:409,CONFIGURATION:503,UPSTREAM:502,TIMEOUT:504,CANCELED:408}[error.code];
      return Response.json({error:error.message},{status,headers});
    }
    const message=error instanceof Error?error.message:'';
    const status=message==='Unauthorized'?401:message==='Forbidden'?403:503;
    return Response.json({error:status===401?'Please sign in to Northside HQ.':status===403?'Your staff account cannot access this inventory.':'Verification is unavailable. Retry or contact an administrator.'},{status,headers});
  }
}

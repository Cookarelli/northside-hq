import 'server-only';
import {identity} from '@/lib/storage';
import {agreementGate} from '@/lib/agreements';
import {fetchSlabReadiness} from '@/lib/slab-reconciliation';
export type {SlabReadiness} from '@/lib/slab-reconciliation';

export async function lookupSlab(sku: string, request?: Request) {
  await identity(request);
  if ((await agreementGate()).required) throw new Error('Forbidden');
  return fetchSlabReadiness(sku,process.env.SLAB_SHOPIFY_ADMIN_TOKEN,request?.signal);
}

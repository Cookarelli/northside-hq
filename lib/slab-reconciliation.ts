export const SLAB_LOOKUP_TIMEOUT_MS = 10_000;
export const GRIFFEY_SKU = 'NS0E2533A86A5C';
export const GRIFFEY_PRODUCT_ID = '16272307028337';
export const GRIFFEY_VARIANT_ID = '69329945919857';
const scanBase = 'https://northsidecollectibles.com/pages/slab-scan#';
const shop = '9i3hnb-jw.myshopify.com';
const location = 'gid://shopify/Location/121087263089';

export type SlabReadiness = {
  sku: string; title: string; productId: string; variantId: string; status: string;
  price: string; available: number | null; tracked: boolean; barcodes: string[];
  scanUrl: string; labelCodesReady: boolean; photosReady: boolean;
};
type LookupCode = 'INVALID_SKU' | 'CONFLICT' | 'CONFIGURATION' | 'UPSTREAM' | 'TIMEOUT' | 'CANCELED';
export class SlabLookupError extends Error {
  readonly code: LookupCode;
  constructor(code: LookupCode, message: string) {
    super(message);
    this.name = 'SlabLookupError';
    this.code = code;
  }
}
export function normalizeSlabSku(value: string): string {
  const sku = value.trim().toUpperCase();
  if (!/^NS[A-F0-9]{12}$/.test(sku)) throw new SlabLookupError('INVALID_SKU', 'Enter a valid Northside intake SKU.');
  return sku;
}
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SlabLookupError('UPSTREAM', 'Shopify returned incomplete inventory data. Retry verification.');
  return value as Record<string, unknown>;
}
function array(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new SlabLookupError('UPSTREAM', 'Shopify returned incomplete inventory data. Retry verification.');
  return value;
}
export function reconcileSlabResponse(sku: string, payload: unknown): SlabReadiness | null {
  sku = normalizeSlabSku(sku);
  const body = object(payload);
  if (body.errors !== undefined && array(body.errors).length) throw new SlabLookupError('UPSTREAM', 'Shopify could not verify the product. Retry verification.');
  const variants = object(object(body.data).productVariants);
  const nodes = array(variants.nodes);
  const next = object(variants.pageInfo).hasNextPage;
  if (typeof next !== 'boolean') throw new SlabLookupError('UPSTREAM', 'Shopify returned incomplete search results. Retry verification.');
  if (next || nodes.length > 1) throw new SlabLookupError('CONFLICT', 'Multiple matches found. Do not create another product; review the matches in Shopify.');
  if (!nodes.length) return null;
  const variant = object(nodes[0]);
  const product = object(variant.product);
  const variantId = variant.legacyResourceId;
  const productId = typeof product.id === 'string' ? /^gid:\/\/shopify\/Product\/(\d+)$/.exec(product.id)?.[1] : undefined;
  if (variant.sku !== sku || product.handle !== sku.toLowerCase() || typeof variantId !== 'string' || !/^\d+$/.test(variantId) || !productId || variant.id !== 'gid://shopify/ProductVariant/'+variantId) {
    throw new SlabLookupError('CONFLICT', 'The Shopify record does not match this intake. Do not create a replacement product.');
  }
  if (sku === GRIFFEY_SKU && (productId !== GRIFFEY_PRODUCT_ID || variantId !== GRIFFEY_VARIANT_ID)) {
    throw new SlabLookupError('CONFLICT', 'The existing Griffey product IDs do not match the recovery record. Stop and reconcile in Shopify.');
  }
  if (typeof product.title !== 'string' || !product.title.trim() || typeof product.status !== 'string' || !['DRAFT','ACTIVE','ARCHIVED'].includes(product.status) || typeof variant.price !== 'string' || !/^\d+(\.\d{1,2})?$/.test(variant.price)) {
    throw new SlabLookupError('UPSTREAM', 'Shopify returned incomplete product details. Retry verification.');
  }
  const barcodes = array(object(variant.barcodes).nodes).map(code => {
    const value = object(code).value;
    if (typeof value !== 'string') throw new SlabLookupError('UPSTREAM', 'Shopify returned incomplete barcode data. Retry verification.');
    return value;
  });
  const scanUrl = scanBase + variantId;
  const inventory = object(variant.inventoryItem);
  let available: number | null = null;
  if (inventory.inventoryLevel != null) {
    const quantities = array(object(inventory.inventoryLevel).quantities).map(object);
    const quantity = quantities.find(q => q.name === 'available')?.quantity;
    if (typeof quantity === 'number' && Number.isInteger(quantity)) available = quantity;
  }
  const media = array(object(product.media).nodes).map(object);
  return {sku,title:product.title,productId,variantId,status:product.status,price:variant.price,available,tracked:inventory.tracked === true,barcodes,scanUrl,labelCodesReady:barcodes.includes(sku)&&barcodes.includes(scanUrl),photosReady:['front','back'].every(side=>media.some(m=>m.alt===sku+' '+side&&m.status==='READY'))};
}

const query = `query SlabLookup($q:String!,$loc:ID!){
  productVariants(first:2,query:$q){
    nodes{id legacyResourceId sku price barcodes(first:20){nodes{value}}
      inventoryItem{tracked inventoryLevel(locationId:$loc){quantities(names:["available"]){name quantity}}}
      product{id title status handle media(first:10){nodes{alt status}}}}
    pageInfo{hasNextPage}
  }
}`;
export async function fetchSlabReadiness(sku: string, token: string | undefined, requestSignal?: AbortSignal, fetcher: typeof fetch = fetch, timeoutMs = SLAB_LOOKUP_TIMEOUT_MS): Promise<SlabReadiness | null> {
  sku = normalizeSlabSku(sku);
  if (!token) throw new SlabLookupError('CONFIGURATION', 'Shopify read-only access has not been configured for HQ. Contact an administrator.');
  const deadline = AbortSignal.timeout(timeoutMs);
  const signal = requestSignal ? AbortSignal.any([requestSignal, deadline]) : deadline;
  try {
    signal.throwIfAborted();
    const response = await fetcher('https://'+shop+'/admin/api/2026-10/graphql.json',{
      method:'POST',headers:{'Content-Type':'application/json','X-Shopify-Access-Token':token},
      body:JSON.stringify({query,variables:{q:'sku:'+sku,loc:location}}),cache:'no-store',signal,
    });
    if (!response.ok) throw new SlabLookupError('UPSTREAM', 'Shopify could not complete verification. Retry the existing record; do not create another product.');
    const payload: unknown = await response.json();
    signal.throwIfAborted();
    return reconcileSlabResponse(sku,payload);
  } catch (error) {
    if (requestSignal?.aborted) throw new SlabLookupError('CANCELED', 'Verification canceled. No inventory changes were made.');
    if (deadline.aborted) throw new SlabLookupError('TIMEOUT', 'Shopify verification timed out. Retry the existing record; do not create another product.');
    if (error instanceof SlabLookupError) throw error;
    throw new SlabLookupError('UPSTREAM', 'Shopify connection is unavailable. Retry verification.');
  }
}

import 'server-only';
import {identity} from '@/lib/storage';
import {agreementGate} from '@/lib/agreements';

const shop = '9i3hnb-jw.myshopify.com';
const location = 'gid://shopify/Location/121087263089';
const scanBase = 'https://northsidecollectibles.com/pages/slab-scan#';

export type SlabReadiness = {
  sku: string; title: string; productId: string; variantId: string; status: string;
  price: string; available: number | null; tracked: boolean; barcodes: string[];
  scanUrl: string; labelCodesReady: boolean; photosReady: boolean;
};

export async function lookupSlab(sku: string): Promise<SlabReadiness | null> {
  await identity();
  if ((await agreementGate()).required) throw new Error('Staff agreement required.');
  if (!/^NS[A-F0-9]{12}$/.test(sku)) throw new Error('Enter a valid Northside intake SKU.');
  // Read-only until migration and counter acceptance are complete.
  const token = process.env.SLAB_SHOPIFY_ADMIN_TOKEN;
  if (!token) throw new Error('Shopify read-only access has not been configured for HQ.');
  const query = `query SlabLookup($q:String!,$loc:ID!){
    productVariants(first:2,query:$q){
      nodes{id legacyResourceId sku price barcodes(first:20){nodes{value}}
      inventoryItem{tracked inventoryLevel(locationId:$loc){quantities(names:["available"]){name quantity}}}
      product{id title status handle media(first:10){nodes{alt status}}}}
      pageInfo{hasNextPage}
    }
  }`;
  const response = await fetch('https://'+shop+'/admin/api/2026-10/graphql.json',{
    method:'POST',headers:{'Content-Type':'application/json','X-Shopify-Access-Token':token},
    body:JSON.stringify({query,variables:{q:'sku:'+sku,loc:location}}),
    cache:'no-store',signal:AbortSignal.timeout(15000),
  });
  if(!response.ok) throw new Error('Shopify connection is unavailable.');
  const body = await response.json();
  if(body.errors?.length || !body.data?.productVariants) throw new Error('Shopify could not verify the product.');
  const {nodes,pageInfo}=body.data.productVariants;
  if(pageInfo.hasNextPage || nodes.length>1) throw new Error('Multiple matches found. Review the product in Shopify.');
  const v=nodes[0];
  if(!v) return null;
  if(v.sku!==sku || v.product.handle!==sku.toLowerCase() || !/^\d+$/.test(v.legacyResourceId)) throw new Error('The Shopify record does not match this intake.');
  const barcodes:string[]=v.barcodes.nodes.map((code:{value:string})=>code.value);
  const scanUrl=scanBase+v.legacyResourceId;
  const available=v.inventoryItem?.inventoryLevel?.quantities?.find((q:{name:string})=>q.name==='available')?.quantity??null;
  return {sku,title:v.product.title,productId:v.product.id.split('/').pop(),variantId:v.legacyResourceId,status:v.product.status,price:v.price,available,tracked:!!v.inventoryItem?.tracked,barcodes,scanUrl,labelCodesReady:barcodes.includes(sku)&&barcodes.includes(scanUrl),photosReady:['front','back'].every(side=>v.product.media.nodes.some((m:{alt:string;status:string})=>m.alt===sku+' '+side&&m.status==='READY'))};
}

import {lookupSlab,type SlabReadiness} from '@/lib/slab-readiness';

export const metadata={title:'Slab Inventory Tool | Northside HQ'};
export const dynamic='force-dynamic';

export default async function SlabInventoryPage({searchParams}:{searchParams:Promise<{sku?:string|string[]}>}){
  const params=await searchParams;
  const sku=typeof params.sku==='string'?params.sku.trim().toUpperCase():'';
  let record:SlabReadiness|null=null;
  let error='';
  if(sku){
    try{record=await lookupSlab(sku);}
    catch(e){error=e instanceof Error?e.message:'Could not verify the intake.';}
  }
  return <main>
    <section className="panel">
      <p className="brand-word">NORTHSIDE HQ / OPERATIONS</p>
      <h1>Slab Inventory Tool</h1>
      <p>Inventory reconciliation — protected rollout preview.</p>
      <p className="muted">Product creation, editing, printing and publishing remain disabled here until the existing intake records and photographs are migrated and tested.</p>
      <form action="/slab-inventory-tool" method="get">
        <label htmlFor="slab-sku">Northside intake SKU</label>
        <input id="slab-sku" name="sku" defaultValue={sku} pattern="NS[A-Fa-f0-9]{12}" required maxLength={14} placeholder="NS…"/>
        <button type="submit">Verify Shopify record</button>
      </form>
      {error&&<p role="alert">{error}</p>}
      {sku&&!error&&!record&&<p>No matching Shopify record found. Do not recreate an intake until the original database is checked.</p>}
    </section>
    {record&&<section className="panel">
      <h2>{record.title}</h2>
      <dl>
        <dt>SKU</dt><dd>{record.sku}</dd>
        <dt>Shopify status</dt><dd>{record.status}</dd>
        <dt>Price</dt><dd>${record.price}</dd>
        <dt>Retail Floor inventory</dt><dd>{record.available??'Not verified'}</dd>
        <dt>Inventory tracking</dt><dd>{record.tracked?'Enabled':'Not verified'}</dd>
        <dt>Front and back media</dt><dd>{record.photosReady?'Ready':'Needs review'}</dd>
        <dt>Label codes</dt><dd>{record.labelCodesReady?'Both codes registered':'Needs review'}</dd>
        <dt>QR destination</dt><dd><a href={record.scanUrl} target="_blank" rel="noreferrer">{record.scanUrl}</a></dd>
      </dl>
      <p><a href={'https://admin.shopify.com/store/9i3hnb-jw/products/'+record.productId} target="_blank" rel="noreferrer">Inspect existing product in Shopify</a></p>
      <p className="muted">Registered codes do not prove physical printing, scanning, or channel publication.</p>
    </section>}
  </main>;
}

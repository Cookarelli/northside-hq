'use client';

import {useEffect,useRef,useState} from 'react';
import type {SlabReadiness} from '@/lib/slab-reconciliation';

export function SlabReconciliation({initialSku,initialRecord,initialError}:{initialSku:string;initialRecord:SlabReadiness|null;initialError:string}) {
  const [sku,setSku]=useState(initialSku);
  const [record,setRecord]=useState(initialRecord);
  const [error,setError]=useState(initialError);
  const [attempted,setAttempted]=useState(Boolean(initialSku));
  const [loading,setLoading]=useState(false);
  const active=useRef<AbortController|null>(null);
  useEffect(()=>()=>{const request=active.current;active.current=null;request?.abort('unmount');},[]);

  async function verify() {
    if(active.current) return;
    const controller=new AbortController();
    active.current=controller;
    setLoading(true);
    setRecord(null);
    setError('');
    setAttempted(true);
    const timer=setTimeout(()=>controller.abort('timeout'),10000);
    try {
      const query=new URLSearchParams({sku:sku.trim().toUpperCase()});
      const response=await fetch('/api/slab-inventory/reconcile?'+query,{cache:'no-store',signal:controller.signal});
      const payload=await response.json();
      if(active.current!==controller) return;
      if(!response.ok) throw new Error(typeof payload.error==='string'?payload.error:'Verification failed. Retry the existing record.');
      setRecord(payload.record??null);
    } catch(e) {
      if(active.current!==controller) return;
      if(controller.signal.aborted) setError(controller.signal.reason==='timeout'?'Verification timed out after 10 seconds. Retry the existing record.':'Verification canceled. No inventory changes were made.');
      else setError(e instanceof Error&&e.message!=='Failed to fetch'?e.message:'Shopify verification is unavailable. Please retry.');
    } finally {
      clearTimeout(timer);
      if(active.current===controller){active.current=null;setLoading(false);}
    }
  }

  return <>
    <section className="panel">
      <p className="brand-word">NORTHSIDE HQ / OPERATIONS</p>
      <h2>Shopify reconciliation</h2>
      <p>Inventory reconciliation — protected rollout preview.</p>
      <p className="muted">Product creation, editing, printing and publishing remain disabled until the original intake records and photographs are migrated and tested.</p>
      <form onSubmit={e=>{e.preventDefault();void verify();}}>
        <label htmlFor="slab-sku">Northside intake SKU</label>
        <input id="slab-sku" name="sku" value={sku} onChange={e=>setSku(e.target.value)} pattern="NS[A-Fa-f0-9]{12}" required maxLength={14} placeholder="NS…" disabled={loading}/>
        <button type="submit" disabled={loading}>{loading?'Verifying…':error?'Retry verification':'Verify Shopify record'}</button>
        {loading&&<button type="button" onClick={()=>active.current?.abort('user')}>Cancel</button>}
      </form>
      {loading&&<p role="status">Checking the existing Shopify record (10-second limit).</p>}
      {error&&!loading&&<p role="alert">{error}</p>}
      {attempted&&!loading&&!error&&!record&&<p>No matching Shopify record found. Do not recreate an intake until the original database is checked.</p>}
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
  </>;
}

import {writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {JSDOM} from 'jsdom';
import {loadTestModules} from './testLoader.mjs';
const origin='https://ats-stage.supuncompanies.com',base=origin+'/wp-json/wc/store/v1/';
const dom=new JSDOM('<html></html>',{url:'http://localhost:5173'});Object.assign(globalThis,{window:dom.window,document:dom.window.document});
const report={measuredAt:new Date().toISOString(),note:'Sequential single-run developer-machine network measurements; not browser LCP or controlled cold-cache benchmarks.',before:{},after:{},images:[]};
let bytes=0,count=0,requests=0;let start=performance.now();
try{for(let page=1;;page++){const r=await fetch(base+'products?orderby=id&order=asc&per_page=100&page='+page,{signal:AbortSignal.timeout(15000)});const raw=await r.text();if(!r.ok)throw Error('HTTP '+r.status);bytes+=Buffer.byteLength(raw);count+=JSON.parse(raw).length;requests++;if(page>=Number(r.headers.get('x-wp-totalpages')))break;}report.before={ms:Math.round(performance.now()-start),bytes,products:count,requests};}catch(e){report.before={ms:Math.round(performance.now()-start),bytes,products:count,requests,error:e.message}}
const {api,client}=await loadTestModules(origin);const nativeFetch=globalThis.fetch;let newBytes=0,newRequests=0;
globalThis.fetch=async(...args)=>{newRequests++;const r=await nativeFetch(...args);newBytes+=Buffer.byteLength(await r.clone().text());return r};
try{
 start=performance.now();const page=await client.fetchQuery(api.productPageOptions({categorySlug:'electronics',perPage:9}));report.after.electronics={ms:Math.round(performance.now()-start),bytes:newBytes,requests:newRequests,products:page.items.length,total:page.total};
 start=performance.now();const previous=newRequests;await client.fetchQuery(api.productPageOptions({categorySlug:'electronics',perPage:9}));report.after.cachedElectronics={ms:Math.round(performance.now()-start),requests:newRequests-previous};
 start=performance.now();const homeStart=newRequests,byteStart=newBytes;const home=await Promise.all([{}, {onSale:true},{categorySlugs:['perfumes','personal-care']},{orderBy:'rating',order:'desc'}].map(query=>client.fetchQuery(api.productPageOptions({...query,perPage:12}))));report.after.homepage={ms:Math.round(performance.now()-start),bytes:newBytes-byteStart,requests:newRequests-homeStart,products:home.map(result=>result.items.length)};
 const p=await api.getProductById(2969);report.description2969={paragraphs:(p.descriptionHtml.match(/<p[ >]/g)||[]).length,strong:(p.descriptionHtml.match(/<strong[ >]/g)||[]).length,hasLists:/<(ul|ol)[ >]/.test(p.descriptionHtml)};
 const image=await api.getProductById(9642);for(const [kind,url] of [['original',image.image],['thumbnail',image.thumbnail]]){start=performance.now();const r=await nativeFetch(url,{signal:AbortSignal.timeout(15000)});const body=await r.arrayBuffer();report.images.push({productId:9642,kind,status:r.status,ms:Math.round(performance.now()-start),bytes:body.byteLength,url})}
 for(const path of ['products?per_page=1','products/brands?per_page=1','products/collection-data?calculate_price_range=true&calculate_taxonomy_counts[]=product_brand']){const r=await nativeFetch(base+path,{headers:{Origin:'https://react-stage.supuncompanies.com'}});report.after[path]={status:r.status,allowOrigin:r.headers.get('access-control-allow-origin'),expose:r.headers.get('access-control-expose-headers')}}
}finally{client.clear();dom.window.close();globalThis.fetch=nativeFetch;writeFileSync('docs/catalog-measurements.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2))}

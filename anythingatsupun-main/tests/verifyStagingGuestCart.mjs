// Explicit opt-in live staging verification. No checkout/order/payment endpoints exist in this allowlist.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import {loadTestModules} from './testLoader.mjs';
if(!process.argv.includes('--live'))throw Error('Pass --live to create and clean up one isolated staging guest cart.');
const backend='https://ats-stage.supuncompanies.com',frontend='https://react-stage.supuncompanies.com';
const dom=new JSDOM('<html><body><div id="root"></div></body></html>',{url:frontend+'/cart',pretendToBeVisual:true});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,localStorage:dom.window.localStorage,IS_REACT_ACT_ENVIRONMENT:true});
const {loadEnv}=await import('vite');const defaultCartEnabled=loadEnv('production','.','').VITE_WOOCOMMERCE_CART_ENABLED==='true';
const nativeFetch=globalThis.fetch;const calls=[];let simulateOffline=false,lastCart=null,candidate=null,verifiedEmptySession=false,current,store,root;
const report={backend,frontend,date:new Date().toISOString(),tests:[],mutations:[],cleanup:'not required',defaultEnabled:defaultCartEnabled,limitations:['Live HTTP and actual React provider remount in isolated jsdom; not a browser-engine CORS/reload test.']};
const check=(name,action)=>{action();report.tests.push({name,result:'PASS'})};
globalThis.fetch=async(input,options={})=>{
 const url=new URL(input),method=options.method||'GET';
 assert.equal(url.origin,backend,'Staging origin only');
 const route=url.pathname.replace('/wp-json/wc/store/v1/','');
 const allowedGet=route==='cart'||route==='products'||/^products\/[0-9]+$/.test(route)||['products/categories','products/brands','products/collection-data'].includes(route);
 const allowedMutation=['cart/add-item','cart/update-item','cart/remove-item'].includes(route);
 assert.ok((method==='GET'&&allowedGet)||(method==='POST'&&allowedMutation)||(method==='OPTIONS'&&allowedMutation),'Disallowed endpoint/method: '+method+' '+route);
 if(method==='POST')assert.equal(verifiedEmptySession,true,'No mutation before empty isolated guest session verified');
 if(simulateOffline&&route==='cart')throw Error('Deliberately simulated offline GET before any network request');
 const headers=new Headers(options.headers);headers.set('Origin',frontend);
 assert.equal(headers.has('Cookie'),false);assert.equal(headers.has('Authorization'),false);
 const response=await nativeFetch(url,{...options,headers,credentials:'omit',redirect:'error'});
 const event={route,method,status:response.status,tokenSent:headers.has('Cart-Token'),allowOrigin:response.headers.get('access-control-allow-origin'),tokenExposed:(response.headers.get('access-control-expose-headers')||'').toLowerCase().split(',').map(v=>v.trim()).includes('cart-token')};calls.push(event);
 if(route.startsWith('cart')){
  assert.equal(event.allowOrigin,frontend,'Actual cart/preflight response must allow exact staging origin');
  if(method!=='OPTIONS')assert.equal(event.tokenExposed,true,'Cart-Token must be exposed');
  if(response.ok&&method!=='OPTIONS'){lastCart=await response.clone().json();if(route==='cart'&&!event.tokenSent){assert.ok(response.headers.get('Cart-Token'));assert.equal(lastCart.items_count,0);assert.equal(lastCart.items.length,0);verifiedEmptySession=true;}}
 }
 if(method==='POST')report.mutations.push({route,status:response.status,itemCount:lastCart?.items_count,totalMinor:lastCart?.totals?.total_price});
 return response;
};
const React=await import('react');const {createRoot}=await import('react-dom/client');const require=createRequire(import.meta.url);const {BrowserRouter}=require('react-router-dom');const {QueryClientProvider}=require('@tanstack/react-query');
const mount=async()=>{current=await loadTestModules(backend,false,{cartEnabled:true});function Probe(){store=current.useStore();return React.createElement('span',null,store.cartCount)}root=createRoot(document.getElementById('root'));await React.act(async()=>root.render(React.createElement(QueryClientProvider,{client:current.client},React.createElement(BrowserRouter,null,React.createElement(current.StoreProvider,null,React.createElement(Probe))))));};
const until=async(condition,label)=>{const deadline=Date.now()+25000;while(Date.now()<deadline){await React.act(async()=>{await new Promise(r=>setTimeout(r,100))});if(condition())return;}throw Error('Timed out: '+label+'; '+(store?.cartError||''))};
const assertTotals=()=>{assert.equal(store.cartCount,lastCart.items_count);assert.equal(store.cartTotals.total,Number(lastCart.totals.total_price)/10**lastCart.totals.currency_minor_unit);assert.equal(store.cartTotals.subtotal,Number(lastCart.totals.total_items)/10**lastCart.totals.currency_minor_unit);assert.equal(store.cart.reduce((sum,item)=>sum+item.qty,0),store.cartCount);};
try{
 assert.equal(localStorage.length,0);
 await mount();await until(()=>!store.cartLoading,'fresh initialization');
 check('Checkout submission marker stays disabled',()=>assert.equal(current.checkoutPreparation.CHECKOUT_SUBMISSIONS_ENABLED,false));await assert.rejects(current.checkoutRepository.createCheckout({}),/unavailable in staging/);
 check('Fresh empty guest cart with readable exposed token',()=>{assert.equal(verifiedEmptySession,true);assert.equal(store.cartApiEnabled,true);assert.equal(store.cartCount,0)});
 for(const route of ['cart/add-item','cart/update-item','cart/remove-item']){let response;await React.act(async()=>{response=await fetch(backend+'/wp-json/wc/store/v1/'+route,{method:'OPTIONS',headers:{'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type,cart-token'}})});assert.ok(response.ok);const allowed=response.headers.get('access-control-allow-headers')?.toLowerCase()||'';assert.ok(allowed.includes('cart-token')&&allowed.includes('content-type'));}
 report.tests.push({name:'All mutation CORS preflights',result:'PASS'});
 let page;await React.act(async()=>{page=await current.api.fetchProductPage({perPage:12,inStock:true})});candidate=page.items.find(product=>product.stock&&!product.options);assert.ok(candidate,'An in-stock simple product is required');
 let categories;await React.act(async()=>{categories=await current.api.getCategoryTerms()});check('Catalog and categories',()=>{assert.ok(page.total>0);assert.ok(categories.length>0)});report.productId=candidate.id;
 await React.act(async()=>store.add(candidate,1));check('Real add quantity 1 and returned totals',()=>{assert.equal(store.cart.length,1);assert.equal(store.cart[0].product.id,candidate.id);assert.equal(store.cart[0].qty,1);assertTotals()});
 await React.act(async()=>store.setQty(store.cart[0].key,2));await until(()=>!store.cartLoading,'quantity update');check('Real update quantity 2 and returned totals',()=>{assert.equal(store.cart[0].qty,2);assertTotals();assert.equal(store.cart[0].lineSubtotal,store.cart[0].product.price*2)});
 const posts=calls.filter(c=>c.method==='POST').length;
 await React.act(async()=>root.unmount());current.client.clear();store=null;await mount();await until(()=>!store.cartLoading,'new React/module initialization');
 check('Persisted token and cart survive fresh module/React remount without duplicate import',()=>{assert.equal(store.cartApiEnabled,true);assert.equal(store.cart[0].qty,2);assertTotals();assert.equal(calls.filter(c=>c.method==='POST').length,posts);assert.equal(calls.filter(c=>c.route==='cart'&&!c.tokenSent).length,1);assert.ok(current.guestCart.readGuestCartRecords().some(item=>item.productId===candidate.id&&item.quantity===2))});
 await React.act(async()=>store.remove(store.cart[0].key));await until(()=>!store.cartLoading,'remove');check('Real remove and empty cart totals',()=>{assert.equal(store.cartCount,0);assert.equal(store.cart.length,0);assertTotals()});
 let final;await React.act(async()=>{final=await current.cartApi.getStoreCart()});assert.equal(final.itemCount,0);report.cleanup='PASS: isolated server cart empty after remove and confirming GET';
 simulateOffline=true;await React.act(async()=>store.reloadCart());await until(()=>!store.cartLoading,'offline fallback');check('Offline GET activates local fallback',()=>{assert.equal(store.cartApiEnabled,false);assert.equal(store.cartTotals,null);assert.ok(store.cartError)});
 const mutationCount=calls.filter(c=>c.method==='POST').length;await React.act(async()=>store.add(candidate,1));check('Local-only add preserved without server mutation during outage',()=>{assert.equal(store.cartCount,1);assert.equal(calls.filter(c=>c.method==='POST').length,mutationCount);assert.equal(current.guestCart.readGuestCartRecords()[0].quantity,1)});simulateOffline=false;
 report.result='PASS';
}catch(error){report.result='FAIL';report.error=error.message;process.exitCode=1;
}finally{
 simulateOffline=false;
 // Cleanup only this verified-new empty-at-bootstrap session and this script's chosen product.
 if(verifiedEmptySession&&candidate&&current){try{const cart=await current.cartApi.getStoreCart();for(const line of cart.items){assert.equal(line.product.id,candidate.id,'Unexpected item; refuse to modify it');await current.cartApi.removeStoreCartItem(line.key)}const empty=await current.cartApi.getStoreCart();assert.equal(empty.itemCount,0);report.cleanup='PASS: isolated staging guest cart confirmed empty';}catch(error){report.cleanup='FAILED: '+error.message;process.exitCode=1;}}
 if(root)await React.act(async()=>root.unmount());current?.client.clear();globalThis.fetch=nativeFetch;dom.window.close();
 report.requests=calls;await fs.writeFile('docs/STAGING-CART-VERIFICATION.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}

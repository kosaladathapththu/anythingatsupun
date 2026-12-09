// Staging cart-only opt-in. Never calls checkout, order or payment routes.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {loadTestModules} from './testLoader.mjs';
if(!process.argv.includes('--live'))throw Error('Pass --live for one isolated staging guest cart.');
const couponOnly=process.argv.includes('--coupon-only');
const backend='https://ats-stage.supuncompanies.com',frontend='https://react-stage.supuncompanies.com';
const dom=new JSDOM('',{url:frontend});Object.assign(globalThis,{window:dom.window,document:dom.window.document,localStorage:dom.window.localStorage});
const nativeFetch=globalThis.fetch;let isolated=false,api,lastCart;const requests=[];
const report={date:new Date().toISOString(),backend,result:'PENDING',tests:[],requests,cleanup:'not required',limitations:['Node HTTP verifies CORS headers but does not enforce browser CORS.','Successful coupon acceptance requires a backend-provided test coupon.','No checkout, order creation, payment or real customer data.']};
globalThis.fetch=async(input,options={})=>{
 const url=new URL(input),method=options.method||'GET',route=url.pathname.replace('/wp-json/wc/store/v1/','');
 assert.equal(url.origin,backend);assert.ok(method==='GET'&&route==='cart'||method==='POST'&&['cart/add-item','cart/remove-item','cart/update-customer','cart/select-shipping-rate','cart/apply-coupon','cart/remove-coupon'].includes(route));
 if(method==='POST')assert.equal(isolated,true);
 const headers=new Headers(options.headers);headers.set('Origin',frontend);assert.ok(!headers.has('Cookie')&&!headers.has('Authorization'));
 const response=await nativeFetch(url,{...options,headers,credentials:'omit',redirect:'error'});requests.push({route,method,status:response.status});
 assert.equal(response.headers.get('access-control-allow-origin'),frontend);
 if(!response.ok){const error=await response.clone().json();report.validation={code:error.code,params:error.data?.params,details:error.data?.details};}
 if(response.ok){assert.ok((response.headers.get('access-control-expose-headers')||'').toLowerCase().includes('cart-token'));lastCart=await response.clone().json();}
 return response;
};
const pass=(name)=>report.tests.push({name,result:'PASS'});
try{
 const modules=await loadTestModules(backend,false,{cartEnabled:true,shippingPreparationEnabled:true});api=modules.cartApi;modules.client.clear();
 let cart=await api.getStoreCart();assert.equal(cart.itemCount,0);isolated=true;pass('Fresh isolated empty session');
 cart=await api.addStoreCartItem(2699,1);assert.equal(cart.itemCount,1);
 if(!couponOnly){
 const values={firstName:'Synthetic',lastName:'Test',email:'guest@example.test',phone:'0000000000',address:'Synthetic Test Address',city:'Colombo',district:'Western Province',state:'CMB',postalCode:'00100'};
 cart=await api.updateStoreCartCustomer(modules.checkoutPreparation.guestCartAddresses(values));pass('Real cart address update accepted with synthetic details only');
 report.shipping={rateCount:cart.shippingRates.length,shipping:cart.totals.shipping,total:cart.totals.total,currency:cart.totals.currencyCode};
 assert.equal(cart.totals.total,Number(lastCart.totals.total_price)/10**lastCart.totals.currency_minor_unit);
 if(cart.shippingRates.length){const rate=cart.shippingRates[0];cart=await api.selectStoreCartShippingRate(rate.packageId,rate.id);assert.ok(cart.shippingRates.some(r=>r.id===rate.id&&r.packageId===rate.packageId&&r.selected));pass('Real server-returned shipping rate selected and authoritative totals mapped');}
 else report.tests.push({name:'Shipping rate selection',result:'BLOCKED: no rates returned for synthetic address'});
 }
 const invalid='AAS-SYNTHETIC-INVALID-20261208';let rejected=false;try{cart=await api.applyStoreCartCoupon(invalid);}catch(error){assert.ok(error instanceof Error);assert.equal(requests.at(-1).status,400);rejected=true;}
 assert.equal(rejected,true,'Synthetic invalid coupon unexpectedly accepted');pass('Real invalid coupon rejected by WooCommerce');
 report.result='PASS';
}catch(error){report.result='FAIL';report.error=error.message;process.exitCode=1;}
finally{
 if(isolated&&api){try{let cart=await api.getStoreCart();for(const item of cart.items)await api.removeStoreCartItem(item.key);cart=await api.getStoreCart();assert.equal(cart.itemCount,0);report.cleanup='PASS: isolated cart confirmed empty';}catch(error){report.cleanup='FAIL: '+error.message;process.exitCode=1;}}
 dom.window.close();await fs.writeFile(couponOnly?'docs/STAGING-COUPON-VERIFICATION.json':'docs/STAGING-CART-PREPARATION-VERIFICATION.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}

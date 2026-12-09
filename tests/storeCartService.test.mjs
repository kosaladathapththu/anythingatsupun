import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import vm from 'node:vm';
import assert from 'node:assert/strict';

// Synthetic fixtures only. fetch is always replaced; this test cannot reach the network.
const fixture=(quantity=1)=>({items:quantity?[{key:'item-key',id:11,quantity,name:'Synthetic product',sku:'TEST',description:'',short_description:'',images:[],prices:{price:'100000',regular_price:'100000',currency_minor_unit:2},quantity_limits:{maximum:3},totals:{line_subtotal:'100000',line_total:'90000',currency_minor_unit:2}}]:[],items_count:quantity,totals:{currency_code:'LKR',currency_minor_unit:2,total_items:'100000',total_discount:'10000',total_shipping:'5000',total_tax:'1000',total_fees:'2000',total_price:'98000'}});
const response=(data=fixture(),status=200,token='token-1')=>({ok:status<400,status,headers:{get:name=>name==='Cart-Token'?token:null},json:async()=>data});
const storage=new Map();
function load(enabled=true,base='https://trusted.test/wp-json/wc/store/v1',dev=false){
 const env={DEV:dev,VITE_WOOCOMMERCE_CART_ENABLED:String(enabled),VITE_WOOCOMMERCE_CART_API_BASE_URL:base};
 let source=readFileSync(new URL('../src/services/storeCartService.ts',import.meta.url),'utf8').replace(/^import .*\r?\n/gm,'').replace(/import\.meta\.env\.([A-Z_]+)/g,(_,key)=>JSON.stringify(env[key])??'undefined');
 source=stripTypeScriptTypes(source).replaceAll('export ','');
 const calls=[],responses=[];
 const context={window:{location:{origin:'http://localhost:5173'}},URL,AbortSignal,Error,localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)},document:{createElement:()=>({set innerHTML(value){this.textContent=value.replace(/<[^>]*>/g,'')}})},mapWooProduct:item=>({id:item.id,name:item.name,price:Number(item.prices.price)/100}),fetch:async(url,options)=>{calls.push({url:String(url),options});const next=responses.shift();if(next instanceof Error)throw next;if(!next)throw new Error('Unexpected mock request');return next;}};
 vm.runInNewContext(source+';this.api={getStoreCart,addStoreCartItem,updateStoreCartItem,removeStoreCartItem,StoreCartError,mapStoreCart}',context);
 return {api:context.api,calls,responses};
}
for(const [enabled,base] of [[false,'https://trusted.test/store'],[true,'http://staging.test/store'],[true,'/store-api'],[true,'https://user:secret@trusted.test/store']]){
 const test=load(enabled,base);await assert.rejects(test.api.getStoreCart());await assert.rejects(test.api.addStoreCartItem(11,1));assert.equal(test.calls.length,0);
}
storage.clear();let test=load();test.responses.push(response(),response(fixture(2),200,'token-2'));
let cart=await test.api.addStoreCartItem(11,2);assert.equal(test.calls.length,2);assert.equal(test.calls[0].options.method,'GET');assert.equal(test.calls[1].options.headers['Cart-Token'],'token-1');assert.equal(test.calls[1].options.headers.Nonce,undefined);assert.deepEqual(JSON.parse(test.calls[1].options.body),{id:11,quantity:2});assert.equal(cart.totals.total,980);assert.equal(cart.items[0].lineTotal,900);assert.equal(cart.totals.subtotal,1000);assert.equal(cart.totals.currencyCode,'LKR');
// A new module instance simulates refreshing the page, preserving only token storage.
test=load();test.responses.push(response(),response(),response(fixture(0)));
await test.api.getStoreCart();assert.equal(test.calls[0].options.headers['Cart-Token'],'token-2');
await test.api.updateStoreCartItem('item-key',3);assert.deepEqual(JSON.parse(test.calls[1].options.body),{key:'item-key',quantity:3});
cart=await test.api.removeStoreCartItem('item-key');assert.equal(cart.items.length,0);assert.deepEqual(JSON.parse(test.calls[2].options.body),{key:'item-key'});
for(const call of test.calls){assert.equal(call.options.redirect,'error');assert.equal(call.options.credentials,'omit');assert.equal(call.options.cache,'no-store');assert.ok(!/checkout|customer|payment/.test(call.url));}
await assert.rejects(test.api.updateStoreCartItem('item-key',0));
test.responses.push(response({message:'<b>Out of stock</b>',data:{cart:fixture()}},409,null));await assert.rejects(test.api.addStoreCartItem(11,4),error=>error.message==='Out of stock'&&error.cart.items.length===1);
test.responses.push(response({},401,null),response(fixture(),200,'fresh-token'));const beforeExpiry=test.calls.length;await test.api.getStoreCart();assert.equal(test.calls.length,beforeExpiry+2);assert.equal(test.calls.at(-1).options.headers['Cart-Token'],undefined);assert.equal([...storage.values()][0],'fresh-token');
storage.clear();const missing=load();missing.responses.push(response(fixture(),200,null));await assert.rejects(missing.api.getStoreCart(),/header/);
const network=load();network.responses.push(new Error('Mock connection failed'));await assert.rejects(network.api.getStoreCart(),/connection/);
// A failed mutation is not automatically replayed.
const failed=load();failed.responses.push(response(),new Error('Mock timeout'));await assert.rejects(failed.api.addStoreCartItem(11,1),/timeout/);assert.equal(failed.calls.length,2);
console.log('PASS: HTTPS/disabled gates, token persistence/rotation, API totals, mutations, stock conflict, expired/missing token and network failures. No network requests made.');

// Local proxy sessions retain and rotate tokens across requests and refreshes.
storage.clear();test=load(true,'/store-api',true);
test.responses.push(response(),response(fixture(2),200,'proxy-token'));
await test.api.addStoreCartItem(11,2);
assert.equal(test.calls[0].url,'http://localhost:5173/store-api/cart');
assert.equal(test.calls[1].url,'http://localhost:5173/store-api/cart/add-item');
assert.equal(test.calls[1].options.headers['Cart-Token'],'token-1');
test=load(true,'/store-api',true);test.responses.push(response());
await test.api.getStoreCart();assert.equal(test.calls[0].options.headers['Cart-Token'],'proxy-token');
// No other relative paths or protocol-relative hosts are accepted, even in development.
for(const base of ['/other-api','//untrusted.test/store-api','/store-api?redirect=1']){
 const invalid=load(true,base,true);await assert.rejects(invalid.api.getStoreCart());assert.equal(invalid.calls.length,0);
}
const production=load(true,'/store-api',false);await assert.rejects(production.api.getStoreCart());assert.equal(production.calls.length,0);
const direct=load();direct.responses.push(response());await direct.api.getStoreCart();assert.equal(direct.calls[0].options.headers['Cart-Token'],undefined);
console.log('PASS: development proxy routing, token persistence and origin isolation; production rejects proxy URLs.');

// Shipping amounts and selection come only from the authoritative cart payload.
const shippingTest=load();const snapshot=fixture();snapshot.shipping_rates=[{package_id:0,shipping_rates:[{rate_id:'flat_rate:7',name:'Synthetic delivery',price:'45000',taxes:'0',currency_code:'LKR',currency_minor_unit:2,selected:true}]}];
const mappedShipping=shippingTest.api.mapStoreCart(snapshot).shippingRates;assert.equal(mappedShipping[0].price,450);assert.equal(mappedShipping[0].tax,0);assert.equal(mappedShipping[0].selected,true);assert.equal(mappedShipping[0].id,'flat_rate:7');snapshot.shipping_rates[0].shipping_rates[0].price='invalid';assert.throws(()=>shippingTest.api.mapStoreCart(snapshot),/Invalid cart totals/);
console.log('PASS: shipping rate/selection mapping, minor-unit conversion and invalid shipping rejection.');

// Concurrent identical calls share one operation rather than double-adding.
storage.clear();const duplicate=load();duplicate.responses.push(response(),response());const addA=duplicate.api.addStoreCartItem(11,1),addB=duplicate.api.addStoreCartItem(11,1);assert.equal(addA,addB);await Promise.all([addA,addB]);assert.equal(duplicate.calls.filter(call=>call.options.method==='POST').length,1);
const readDuplicate=load();readDuplicate.responses.push(response());const readA=readDuplicate.api.getStoreCart(),readB=readDuplicate.api.getStoreCart();assert.equal(readA,readB);await Promise.all([readA,readB]);assert.equal(readDuplicate.calls.length,1);
console.log('PASS: concurrent cart GET and identical mutation deduplication.');

// Classic link preparation must not silently discard variation/add-on metadata.
const eligible=fixture();eligible.items[0].type='simple';assert.equal(shippingTest.api.mapStoreCart(eligible).items[0].classicCheckoutEligible,true);
for(const extra of [{type:undefined},{variation:[{attribute:'size',value:'large'}]},{item_data:[{key:'engraving',value:'fixture'}]},{extensions:{synthetic:{required:true}}}]){
 const unsupported=fixture();Object.assign(unsupported.items[0],{type:'simple'},extra);assert.equal(shippingTest.api.mapStoreCart(unsupported).items[0].classicCheckoutEligible,false);
}
console.log('PASS: classic checkout eligibility rejects missing product type, variations, add-ons and extension data.');

// Never retry mutations or bypass an authorization denial; only expired-token GET recovery is automatic.
storage.clear();const expiryPost=load();expiryPost.responses.push(response(),response({},401,null));await assert.rejects(expiryPost.api.addStoreCartItem(11,1),/expired/);assert.equal(expiryPost.calls.filter(c=>c.options.method==='POST').length,1);assert.equal(expiryPost.calls.length,2);
const denied=load();denied.responses.push(response({},403,null));await assert.rejects(denied.api.getStoreCart(),/denied/);assert.equal(denied.calls.length,1);
console.log('PASS: expired-token GET restoration, no mutation replay, and no automatic 403/security bypass.');

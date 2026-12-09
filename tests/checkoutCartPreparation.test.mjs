import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {createRequire} from 'node:module';
import {loadTestModules} from './testLoader.mjs';
const dom=new JSDOM('<html><body><div id="root"></div></body></html>',{url:'http://localhost:5173/checkout',pretendToBeVisual:true});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,localStorage:dom.window.localStorage,FormData:dom.window.FormData,HTMLElement:dom.window.HTMLElement,ResizeObserver:class{observe(){}disconnect(){}},requestAnimationFrame:dom.window.requestAnimationFrame.bind(dom.window),IS_REACT_ACT_ENVIRONMENT:true});
window.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});window.scrollTo=()=>{};window.HTMLElement.prototype.scrollIntoView=()=>{};
const calls=[];let shipping=null,selected='flat_rate:1',coupons=[],holdAddress=false,releaseAddress,failAddress=false,noRates=false,unselected=false;
const product={id:11,name:'Synthetic product',prices:{price:'100000',regular_price:'100000',currency_minor_unit:2,currency_code:'LKR'},images:[],categories:[],is_in_stock:true,description:'',short_description:'',average_rating:'0',has_options:false};
const snapshot=()=>({items:[{...product,key:'key-11',quantity:1,quantity_limits:{maximum:10},totals:{line_subtotal:'100000',line_total:'100000',currency_minor_unit:2}}],items_count:1,needs_shipping:true,coupons:coupons.map(code=>({code})),shipping_rates:shipping===null?[]:[{package_id:0,shipping_rates:[{rate_id:'flat_rate:1',name:'Synthetic standard',price:'45000',taxes:'0',currency_code:'LKR',currency_minor_unit:2,selected:!unselected&&selected==='flat_rate:1'},{rate_id:'flat_rate:2',name:'Synthetic express',price:'60000',taxes:'0',currency_code:'LKR',currency_minor_unit:2,selected:!unselected&&selected==='flat_rate:2'}]}],totals:{currency_code:'LKR',currency_minor_unit:2,total_items:'100000',total_discount:coupons.length?'10000':'0',total_shipping:shipping,total_tax:'0',total_fees:'0',total_price:String(100000+Number(shipping||0)-(coupons.length?10000:0))}});
globalThis.fetch=async(input,options={})=>{
 const url=new URL(input),method=options.method||'GET',body=options.body?JSON.parse(options.body):null;calls.push({url,method,body,headers:options.headers});
 assert.equal(url.origin,'https://staging.test');assert.ok(!/checkout|orders|payment/.test(url.pathname));
 if(url.pathname.includes('/cart')){
  assert.ok(['/cart','/cart/update-customer','/cart/select-shipping-rate','/cart/apply-coupon','/cart/remove-coupon'].some(path=>url.pathname==='/wp-json/wc/store/v1'+path));
  await new Promise(resolve=>setTimeout(resolve,20));
  if(method==='POST'){assert.equal(options.headers['Cart-Token'],'synthetic-token');assert.equal(options.credentials,'omit');}
  if(url.pathname.endsWith('update-customer')){if(holdAddress){holdAddress=false;await new Promise(resolve=>releaseAddress=resolve)}shipping=noRates?null:'45000';selected='flat_rate:1';if(failAddress){failAddress=false;throw Error('Synthetic lost shipping response')}}
  if(url.pathname.endsWith('select-shipping-rate')){unselected=false;selected=body.rate_id;shipping=selected==='flat_rate:1'?'45000':'60000';}
  if(url.pathname.endsWith('apply-coupon')){if(!['SYNTHETIC','BLUR'].includes(body.code))return new Response(JSON.stringify({message:'Synthetic invalid coupon',data:{cart:snapshot()}}),{status:400});coupons=[body.code];}
  if(url.pathname.endsWith('remove-coupon'))coupons=[];
  return new Response(JSON.stringify(snapshot()),{headers:{'Cart-Token':'synthetic-token'}});
 }
 return new Response(JSON.stringify(url.pathname.endsWith('categories')?[]:[product]),{headers:{'X-WP-Total':'1','X-WP-TotalPages':'1'}});
};
const React=await import('react');const {createRoot}=await import('react-dom/client');const {QueryClientProvider}=createRequire(import.meta.url)('@tanstack/react-query');
const {App,client,checkoutPreparation:prep}=await loadTestModules('https://staging.test',true,{cartEnabled:true,shippingPreparationEnabled:true});const root=createRoot(document.getElementById('root'));
const settle=async()=>{for(let i=0;i<4;i++)await React.act(async()=>{await new Promise(r=>setTimeout(r,40))})};
const button=text=>[...document.querySelectorAll('button')].find(el=>el.textContent===text);
const click=async(text,twice=false)=>{await React.act(async()=>{button(text).click();if(twice)button(text).click()});await settle()};
let form;const fill=async(values)=>React.act(async()=>{for(const [key,value]of Object.entries(values)){const el=form.elements.namedItem(key);el.value=value;el.dispatchEvent(new window.Event('input',{bubbles:true}))}});
const values={firstName:'Synthetic',lastName:'Fixture',email:'guest@example.test',phone:'0000000000',address:'Synthetic Address',city:'Synthetic City',district:'Western Province',state:'CMB',postalCode:'00000'};
const wait=async(ms=950)=>{const end=Date.now()+ms;while(Date.now()<end)await React.act(async()=>{await new Promise(resolve=>setTimeout(resolve,Math.min(50,end-Date.now())))});};
const posts=route=>calls.filter(call=>call.method==='POST'&&call.url.pathname.endsWith(route));
const confirm=async(code,enter=true)=>{await fill({coupon:code});await React.act(async()=>{if(enter)form.elements.coupon.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));form.elements.coupon.dispatchEvent(new window.FocusEvent('focusout',{bubbles:true}));});await settle()};
try{
 await React.act(async()=>root.render(React.createElement(QueryClientProvider,{client},React.createElement(App))));await settle();form=document.querySelector('form.checkout-layout');assert.ok(form);
 assert.equal(button('Calculate shipping'),undefined);assert.equal(button('Validate coupon'),undefined);assert.ok(!document.body.textContent.includes('Connect the WooCommerce cart to calculate'));
 await wait();assert.equal(posts('update-customer').length,0,'Incomplete addresses do not trigger shipping');
 await fill(values);assert.ok(document.querySelector('[aria-busy="true"]'),'Shipping exposes a loading state during debounce');await wait(180);await fill({postalCode:'123'});await wait(150);await fill({postalCode:'00000'});await wait(950);
 let addressCalls=posts('update-customer');assert.equal(addressCalls.length,1,'Rapid edits must debounce into one request');
 assert.equal(addressCalls[0].body.billing_address.phone,'+94000000000');assert.equal(addressCalls[0].body.shipping_address.address_1,'Synthetic Address');assert.equal(addressCalls[0].body.billing_address.state,'CMB');assert.ok(document.querySelector('.checkout-summary-totals').textContent.includes('1,450'));
 await React.act(async()=>form.querySelectorAll('input[name="shipping-package-0"]')[1].click());await settle();assert.ok(document.querySelector('.checkout-summary-totals').textContent.includes('1,600'));
 let submitted=0;form.addEventListener('submit',()=>submitted++);await confirm('SYNTHETIC');assert.equal(submitted,0,'Coupon Enter must not submit the form');assert.equal(posts('apply-coupon').length,1,'Enter followed by blur must apply once');assert.ok(document.querySelector('.checkout-summary-totals').textContent.includes('1,500'));
 await confirm('SYNTHETIC');assert.equal(posts('apply-coupon').length,1,'Already applied coupon must not repeat');await click('Remove coupon');assert.ok(document.querySelector('.checkout-summary-totals').textContent.includes('1,600'));
 await confirm('BLUR',false);assert.equal(posts('apply-coupon').length,2,'Blur alone applies the confirmed code');await click('Remove coupon');
 holdAddress=true;await fill({city:'In flight synthetic city'});await wait(760);assert.equal(typeof releaseAddress,'function');await fill({city:'Latest synthetic city'});await confirm('SYNTHETIC');assert.equal(posts('apply-coupon').length,2,'Coupon waits for the current address mutation');assert.ok(document.querySelector('.checkout-summary-totals').textContent.includes('Not calculated'));
 await React.act(async()=>releaseAddress());await wait(1000);await settle();assert.equal(posts('apply-coupon').length,3,'Queued coupon confirmation is preserved and sent once');assert.equal(posts('update-customer').at(-1).body.billing_address.city,'Latest synthetic city');assert.ok(document.querySelector('.checkout-summary-totals').textContent.includes('1,350'));
 await React.act(async()=>document.querySelector('.different-address-toggle input').click());await fill({shippingFirstName:'Synthetic',shippingLastName:'Recipient',shippingPhone:'0000000000',shippingAddress:'Synthetic Shipping Address',shippingDistrict:'Southern Province',shippingState:'GAL',shippingCity:'Synthetic Delivery City',shippingPostalCode:'00000'});await wait();assert.equal(posts('update-customer').at(-1).body.shipping_address.state,'GAL');
 failAddress=true;await fill({shippingCity:'Uncertain synthetic city'});await wait();assert.ok(document.body.textContent.includes('Synthetic lost shipping response'));const before=posts('update-customer').length;await wait();assert.equal(posts('update-customer').length,before,'Uncertain shipping mutation must not auto-replay');
 await click('Reload and reconcile cart');await wait();assert.equal(posts('update-customer').length,before,'GET reconciliation must not replay shipping');assert.ok(document.body.textContent.includes('Review your items'));
 await fill({shippingCity:'Reviewed synthetic city'});await wait();assert.equal(posts('update-customer').length,before+1,'A new address edit after reconciliation resumes calculation');
 unselected=true;await fill({shippingCity:'Choose method synthetic city'});await wait();assert.ok(document.querySelector('.checkout-summary-totals').textContent.includes('Unavailable'),'Final total waits for a selected rate for every package');await React.act(async()=>form.querySelector('input[name="shipping-package-0"]').click());await settle();assert.ok(!document.querySelector('.checkout-summary-totals').textContent.includes('Unavailable'));
 noRates=true;await fill({shippingCity:'Unsupported synthetic city'});await wait();assert.ok(document.body.textContent.includes('No shipping method is available'));assert.ok(document.querySelector('.checkout-summary-totals').textContent.includes('Unavailable'));const noRateCalls=posts('update-customer').length;await wait();assert.equal(posts('update-customer').length,noRateCalls,'Unavailable shipping does not loop');
 await confirm('INVALID');assert.ok(document.body.textContent.includes('Synthetic invalid coupon'));assert.ok(document.querySelector('.checkout-summary-totals').textContent.includes('Unavailable'));
 const couponAttempts=posts('apply-coupon').length;await click('Reload and reconcile cart');await wait();assert.equal(posts('apply-coupon').length,couponAttempts,'Uncertain coupons are not automatically replayed');await confirm('INVALID');assert.equal(posts('apply-coupon').length,couponAttempts+1,'Only a deliberate confirmation can retry after reconciliation');
 assert.ok([...form.querySelectorAll('input[name="payment"]')].every(el=>el.disabled&&!el.checked));assert.ok(document.querySelector('.checkout-place-order').disabled);assert.equal(prep.CHECKOUT_SUBMISSIONS_ENABLED,false);
 const storage=JSON.stringify([...Array(localStorage.length)].map((_,i)=>localStorage.getItem(localStorage.key(i))));assert.ok(!storage.includes('guest@example.test'));assert.ok(!storage.includes('Synthetic Address'));
 console.log('PASS: automatic debounced shipping, loading/stale-address handling, Enter/blur coupon deduplication and queueing, separate delivery address, unavailable rates, GET-only uncertainty reconciliation, disabled orders/payments. Mocked only.');
}finally{await React.act(async()=>root.unmount());client.clear();dom.window.close()}

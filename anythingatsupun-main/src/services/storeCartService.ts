import {mapWooProduct} from './productService';
import type {CartLine,StoreCart} from '../types/commerce';

export const cartApiEnabled=import.meta.env.VITE_WOOCOMMERCE_CART_ENABLED==='true';
export function cartApiBase():URL {
 if(!cartApiEnabled)throw new Error('Store API cart integration is disabled.');
 const base=import.meta.env.VITE_WOOCOMMERCE_CART_API_BASE_URL?.trim().replace(/\/+$/,'')||'';
 // Only the existing same-origin Vite route is allowed as a development proxy.
 if(import.meta.env.DEV&&base==='/store-api')return new URL(base+'/',window.location.origin);
 let url:URL;
 try {url=new URL(base+'/');} catch {throw new Error('Configure a trusted HTTPS cart API before enabling cart integration.');}
 // Production and direct connections still require HTTPS; redirects remain rejected.
 if(!/^https:\/\//i.test(base)||url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw new Error('Cart integration requires a trusted absolute HTTPS API URL.');
 return url;
}
interface WooCartItem {
 type?:string;variation?:unknown[];item_data?:unknown[];extensions?:Record<string,unknown>;key:string;id:number;quantity:number;name:string;sku:string;description:string;short_description:string;
 images:Array<{src:string}>;prices:{price:string;regular_price:string;currency_minor_unit:number};
 quantity_limits:{maximum:number};totals:{line_subtotal:string;line_total:string;currency_minor_unit:number};
}
interface WooCart {
 items:WooCartItem[];items_count:number;needs_shipping?:boolean;
 coupons?:Array<{code:string}>;
 shipping_rates?:Array<{package_id:number;shipping_rates:Array<{rate_id:string;name:string;price:string;taxes:string;currency_code:string;currency_minor_unit:number;selected:boolean}>}>;
 totals:{currency_code:string;currency_minor_unit:number;total_items:string;total_discount:string;total_shipping:string|null;total_tax:string;total_fees:string;total_price:string};
}
const plain=(message:string)=>{const element=document.createElement('div');element.innerHTML=message;return element.textContent?.trim()||'Unable to update your cart.'};
const amount=(value:string,minor:number)=>{
 if(typeof value!=='string'||!/^\d+$/.test(value)||!Number.isInteger(minor)||minor<0||minor>6)throw new Error('Invalid cart totals received from the store.');
 return Number(value)/10**minor;
};
export function mapStoreCart(cart:WooCart):StoreCart {
 if(!cart||!Array.isArray(cart.items)||!cart.totals||!Number.isInteger(cart.items_count)||cart.items_count<0)throw new Error('Invalid cart response received from the store.');
 const t=cart.totals,minor=t.currency_minor_unit;
 if(!/^[A-Z]{3}$/.test(t.currency_code))throw new Error('Invalid cart currency received from the store.');
 const items:CartLine[]=cart.items.map(item=>{
  if(!item.key||!Number.isInteger(item.quantity)||item.quantity<1||!item.totals)throw new Error('Invalid cart item received from the store.');
  return {classicCheckoutEligible:item.type==='simple'&&!(item.variation?.length)&&!(item.item_data?.length)&&!Object.keys(item.extensions||{}).length,key:item.key,qty:item.quantity,product:mapWooProduct({...item,categories:[],is_in_stock:item.quantity_limits?.maximum!==0,average_rating:'0',has_options:false}),lineSubtotal:amount(item.totals.line_subtotal,item.totals.currency_minor_unit),lineTotal:amount(item.totals.line_total,item.totals.currency_minor_unit)};
 });
 const shippingRates=(cart.shipping_rates||[]).flatMap(group=>{
  if(!Number.isInteger(group.package_id)||!Array.isArray(group.shipping_rates))throw new Error('Invalid shipping package received from the store.');
  return group.shipping_rates.map(rate=>{
   if(!rate.rate_id||!rate.name||!/^[A-Z]{3}$/.test(rate.currency_code))throw new Error('Invalid shipping rate received from the store.');
   return {packageId:group.package_id,id:rate.rate_id,name:plain(rate.name),price:amount(rate.price,rate.currency_minor_unit),tax:amount(rate.taxes,rate.currency_minor_unit),currencyCode:rate.currency_code,selected:rate.selected===true};
  });
 });
 return {needsShipping:cart.needs_shipping,items,itemCount:cart.items_count,shippingRates,couponCodes:(cart.coupons||[]).map(coupon=>plain(coupon.code)),totals:{subtotal:amount(t.total_items,minor),discount:amount(t.total_discount,minor),shipping:t.total_shipping===null?null:amount(t.total_shipping,minor),tax:amount(t.total_tax,minor),fees:amount(t.total_fees,minor),total:amount(t.total_price,minor),currencyCode:t.currency_code,currencyMinorUnit:minor}};
}
export class StoreCartError extends Error {
 cart?:StoreCart;
 status?:number;
 constructor(message:string,cart?:StoreCart,status?:number){super(message);this.cart=cart;this.status=status}
}
let memoryToken='';let tokenScope='';let queue:Promise<unknown>=Promise.resolve();
function sessionKey(base:URL){return 'aas-store-cart-token:'+base.href;}
function token(base:URL){
 if(tokenScope!==base.href){tokenScope=base.href;memoryToken='';try{memoryToken=localStorage.getItem(sessionKey(base))||''}catch{}}
 return memoryToken;
}
function saveToken(base:URL,value:string){tokenScope=base.href;memoryToken=value;try{value?localStorage.setItem(sessionKey(base),value):localStorage.removeItem(sessionKey(base))}catch{}}
async function request(path:string,body?:Record<string,unknown>):Promise<StoreCart> {
 const base=cartApiBase();
 const currentToken=token(base);
 const headers:Record<string,string>={Accept:'application/json'};
 if(currentToken)headers['Cart-Token']=currentToken;
 if(body)headers['Content-Type']='application/json';
 const response=await fetch(new URL(path,base),{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
 const data=await response.json();
 if(!response.ok){
  if(response.status===401){saveToken(base,'');throw new StoreCartError('Your cart session expired. Reload the cart to restore it safely.',undefined,401);}
  if(response.status===403)throw new StoreCartError('The store denied this cart request. Your saved cart is preserved; reconnect when access is available.',undefined,403);
  let cart:StoreCart|undefined;
  if(data?.data?.cart)cart=mapStoreCart(data.data.cart);
  throw new StoreCartError(plain(typeof data?.message==='string'?data.message:'Unable to update your cart. Please try again.'),cart);
 }
 const cart=mapStoreCart(data);
 const nextToken=response.headers.get('Cart-Token');
 if(nextToken)saveToken(base,nextToken);
 if(!nextToken&&!currentToken)throw new StoreCartError('Cart session header is unavailable. Configure CORS to expose Cart-Token before enabling integration.');
 return cart;
}
function serialized<T>(operation:()=>Promise<T>):Promise<T>{const result=queue.then(operation);queue=result.catch(()=>{});return result;}
async function ensureSession(){const base=cartApiBase();if(!token(base))await request('cart');}
function quantity(value:number){if(!Number.isInteger(value)||value<1)throw new Error('Quantity must be a positive whole number.');return value;}
let cartRead:Promise<StoreCart>|null=null;
const pendingMutations=new Map<string,Promise<StoreCart>>();
export function getStoreCart():Promise<StoreCart>{
 if(cartRead)return cartRead;
 const result=serialized(async()=>{const hadToken=!!token(cartApiBase());try{return await request('cart')}catch(error){if(hadToken&&error instanceof StoreCartError&&error.status===401)return request('cart');throw error;}});cartRead=result;
 const done=()=>{if(cartRead===result)cartRead=null};void result.then(done,done);return result;
}
function mutation(key:string,operation:()=>Promise<StoreCart>):Promise<StoreCart>{
 const pending=pendingMutations.get(key);if(pending)return pending;
 cartRead=null;const result=serialized(operation);pendingMutations.set(key,result);
 const done=()=>{if(pendingMutations.get(key)===result)pendingMutations.delete(key)};void result.then(done,done);return result;
}
export const addStoreCartItem=(id:number,count:number)=>mutation('add:'+id+':'+count,async()=>{if(!Number.isInteger(id)||id<1)throw new Error('Invalid product.');quantity(count);await ensureSession();return request('cart/add-item',{id,quantity:count});});
export const updateStoreCartItem=(key:string,count:number)=>mutation('update:'+key+':'+count,async()=>{quantity(count);if(!key)throw new Error('Cart item is unavailable. Reload the cart.');await ensureSession();return request('cart/update-item',{key,quantity:count});});
export const removeStoreCartItem=(key:string)=>mutation('remove:'+key,async()=>{if(!key)throw new Error('Cart item is unavailable. Reload the cart.');await ensureSession();return request('cart/remove-item',{key});});

// Cart preparation only: none of these routes create orders or submit checkout.
export interface GuestCartAddress {
 first_name:string;last_name:string;company:string;address_1:string;address_2:string;
 city:string;state:string;postcode:string;country:'LK';phone:string;email?:string;
}
export interface GuestCartAddresses {billing_address:GuestCartAddress;shipping_address:GuestCartAddress}
export const updateStoreCartCustomer=(addresses:GuestCartAddresses)=>mutation('address:'+JSON.stringify(addresses),async()=>{
 if(import.meta.env.VITE_WOOCOMMERCE_SHIPPING_PREPARATION_ENABLED!=='true')throw new Error('Shipping calculation is unavailable until the WooCommerce district mapping is verified.');
 for(const address of [addresses.billing_address,addresses.shipping_address]){
  if(address.country!=='LK'||!address.first_name?.trim()||!address.last_name?.trim()||!address.address_1?.trim()||!address.city?.trim()||!address.state?.trim()||!/^\d{5}$/.test(address.postcode)||!/^\+94\d{9}$/.test(address.phone))throw new Error('Please check your delivery details.');
 }
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addresses.billing_address.email||''))throw new Error('Please check your email address.');
 await ensureSession();return request('cart/update-customer',addresses as unknown as Record<string,unknown>);
});
export const selectStoreCartShippingRate=(packageId:number,rateId:string)=>mutation('shipping:'+packageId+':'+rateId,async()=>{
 if(!Number.isInteger(packageId)||packageId<0||!rateId.trim())throw new Error('Select an available shipping method.');
 await ensureSession();return request('cart/select-shipping-rate',{package_id:packageId,rate_id:rateId});
});
function couponCode(code:string){const value=code.trim();if(!value||value.length>100)throw new Error('Enter a coupon code of at most 100 characters.');return value;}
export const applyStoreCartCoupon=(code:string)=>mutation('coupon:'+code.trim(),async()=>{const value=couponCode(code);await ensureSession();return request('cart/apply-coupon',{code:value});});
export const removeStoreCartCoupon=(code:string)=>mutation('remove-coupon:'+code.trim(),async()=>{const value=couponCode(code);await ensureSession();return request('cart/remove-coupon',{code:value});});

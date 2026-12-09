import type {CartLine} from '../types/commerce';
// Preparation only. No navigation, request or order creation is exposed here.
export const CLASSIC_CHECKOUT_HANDOFF_ENABLED=false;
export function prepareClassicCheckoutLink(lines:CartLine[],coupons:string[],storeApiBase:string){
 const api=new URL(storeApiBase);
 if(api.protocol!=='https:'||api.username||api.password||api.search||api.hash||!api.pathname.replace(/\/$/,'').endsWith('/wp-json/wc/store/v1'))throw new Error('A trusted HTTPS WooCommerce API is required.');
 if(!lines.length)throw new Error('Your cart is empty.');
 const seen=new Set<number>();
 const products=lines.map(line=>{
  const id=line.product.id;
  // WooCommerce 11.1 checkout-link supports IDs/quantities; do not drop variation/add-on data.
  if(line.classicCheckoutEligible!==true||!Number.isSafeInteger(id)||id<1||!Number.isSafeInteger(line.qty)||line.qty<1||seen.has(id))throw new Error('This cart needs a verified WooCommerce session handoff.');
  seen.add(id);return id+':'+line.qty;
 });
 if(coupons.length>1||coupons.some(code=>!code.trim()||code.length>100))throw new Error('These coupons need a verified WooCommerce session handoff.');
 const root=api.pathname.replace(/\/wp-json\/wc\/store\/v1\/?$/,'');
 const url=new URL(root+'/checkout-link/',api.origin);url.searchParams.set('products',products.join(','));
 if(coupons.length)url.searchParams.set('coupon',coupons[0]);
 if(url.href.length>1800)throw new Error('This cart needs a verified WooCommerce session handoff.');
 return {enabled:CLASSIC_CHECKOUT_HANDOFF_ENABLED,url:url.href};
}

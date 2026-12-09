import {getStoreCart,addStoreCartItem,updateStoreCartItem} from './storeCartService';
import type {PersistedCartLine,StoreCart} from '../types/commerce';
const localKey='aas-cart',pendingKey='aas-cart-unconfirmed',recoveryKey='aas-cart-recovery';
export function readGuestCartRecords():PersistedCartLine[]{
 try{const data:unknown=JSON.parse(localStorage.getItem(localKey)||'[]');if(!Array.isArray(data))return [];
  return data.flatMap(item=>{const id=Number(item?.productId??item?.id),qty=Number(item?.quantity??item?.qty??1);return Number.isInteger(id)&&id>0&&Number.isInteger(qty)&&qty>0?[{productId:id,quantity:qty}]:[]});
 }catch{return []}
}
export const hasUnconfirmedCartChange=()=>{try{return localStorage.getItem(pendingKey)==='true'}catch{return true}};
export const hasCartRecovery=()=>{try{return !!localStorage.getItem(recoveryKey)}catch{return false}};
export function markCartMutationPending(){
 // If a request may have reached WooCommerce, preserve its pre-request backup.
 if(!hasUnconfirmedCartChange())localStorage.setItem(recoveryKey,localStorage.getItem(localKey)||'[]');
 localStorage.setItem(pendingKey,'true');
}
export function confirmCartSnapshot(cart:StoreCart){
 // Commit a local fallback before clearing the uncertainty marker.
 localStorage.setItem(localKey,JSON.stringify(cart.items.map(item=>({productId:item.product.id,quantity:item.qty}))));
 localStorage.removeItem(pendingKey);
}
export function restoreCartRecovery(){const backup=localStorage.getItem(recoveryKey);if(backup!==null)localStorage.setItem(localKey,backup)}
interface GuestCartConnection {cart:StoreCart;recovered:boolean}
let connecting:Promise<GuestCartConnection>|null=null;
export function synchronizeGuestCart():Promise<GuestCartConnection>{
 if(connecting)return connecting;
 const result=(async()=>{
  const records=readGuestCartRecords(),uncertain=hasUnconfirmedCartChange();
  if(uncertain)localStorage.setItem(recoveryKey,localStorage.getItem(localKey)||'[]');
  let cart=await getStoreCart();
  // Keep both locally saved products and discovered server products as a fallback.
  const backup=new Map(records.map(item=>[item.productId,item.quantity]));
  for(const item of cart.items)backup.set(item.product.id,Math.max(backup.get(item.product.id)||0,item.qty));
  const saved=JSON.stringify([...backup].map(([productId,quantity])=>({productId,quantity})));
  localStorage.setItem(localKey,saved);if(uncertain)localStorage.setItem(recoveryKey,saved);
  // Never replay an uncertain POST, even after a refresh. Reconcile by GET only.
  if(uncertain){confirmCartSnapshot(cart);return {cart,recovered:true};}
  for(const record of records){
   const matches=cart.items.filter(item=>item.product.id===record.productId);
   if(matches.length>1)throw new Error('Multiple server lines match a saved product. Local items remain saved; review the server cart before merging.');
   const current=matches[0];
   if(current&&current.qty>=record.quantity)continue;
   markCartMutationPending();
   cart=current?await updateStoreCartItem(current.key||'',record.quantity):await addStoreCartItem(record.productId,record.quantity);
  }
  confirmCartSnapshot(cart);return {cart,recovered:false};
 })();connecting=result;const done=()=>{if(connecting===result)connecting=null};void result.then(done,done);return result;
}

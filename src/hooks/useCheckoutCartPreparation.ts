import {useEffect,useRef,useState} from 'react';
import type {RefObject} from 'react';
import type {useStore} from '../context/StoreContext';
import {guestCartAddresses,SHIPPING_PREPARATION_ENABLED} from '../services/checkoutPreparation';

const readValues=(form:HTMLFormElement)=>Object.fromEntries([...new FormData(form).entries()].map(([key,value])=>[key,String(value)]));
const canonical=(value:string)=>value.trim().toLowerCase();
export function useCheckoutCartPreparation(store:ReturnType<typeof useStore>,formRef:RefObject<HTMLFormElement|null>,differentShipping:boolean){
 const [revision,setRevision]=useState(0),[tick,setTick]=useState(0);
 const [quotedCart,setQuotedCart]=useState<string|null>(null);const [quoteNeedsShipping,setQuoteNeedsShipping]=useState<boolean|undefined>(undefined);
 const [shipping,setShipping]=useState({state:'idle',message:'Enter your delivery details to calculate shipping automatically.'});
 const [couponMessage,setCouponMessage]=useState('');const [couponBusy,setCouponBusy]=useState(false);
 const [confirmedCoupon,setConfirmedCoupon]=useState<string|null>(null);
 const busy=useRef(false),mounted=useRef(false),lastAddressAttempt=useRef(''),lastCouponAttempt=useRef('');
 const cartSignature=JSON.stringify(store.cart.map(item=>[item.key||item.product.id,item.qty]));
 const latest=useRef({store,differentShipping,cartSignature});latest.current={store,differentShipping,cartSignature};
 const address=()=>{if(!formRef.current)return null;try{return guestCartAddresses({...readValues(formRef.current),notes:'',coupon:''},latest.current.differentShipping)}catch{return null}};
 const addressKey=()=>{const payload=address();return payload?JSON.stringify(payload)+latest.current.cartSignature:''};
 const quoted=quotedCart===cartSignature&&store.cartApiEnabled&&!store.cartError&&!store.cartAutoUpdatesPaused;
 const shippingSelectionRequired=quoted&&quoteNeedsShipping!==false&&(store.cartTotals?.shipping==null||!store.cartShippingRates.length||[...new Set(store.cartShippingRates.map(rate=>rate.packageId))].some(id=>!store.cartShippingRates.some(rate=>rate.packageId===id&&rate.selected)));
 useEffect(()=>{mounted.current=true;setRevision(value=>value+1);return()=>{mounted.current=false}},[]);
 const addressChanged=()=>{store.acknowledgeCartRecovery();setQuotedCart(null);setShipping({state:'idle',message:'Enter a valid delivery address to calculate shipping.'});setRevision(value=>value+1)};
 const couponChanged=()=>{setConfirmedCoupon(null);setCouponMessage('')};
 const confirmCoupon=()=>{
  const code=(formRef.current?readValues(formRef.current).coupon:'')?.trim()||'';
  if(!code)return;if(code.length>100){setCouponMessage('Use a coupon of at most 100 characters.');return;}
  store.acknowledgeCartRecovery();
  if(store.cartCouponCodes.some(value=>canonical(value)===canonical(code))){setCouponMessage('This coupon is already applied.');return;}
  // A deliberate new confirmation after GET reconciliation may retry; passive effects never do.
  if(!busy.current&&!store.cartLoading&&!store.cartError)lastCouponAttempt.current='';
  setConfirmedCoupon(code);setTick(value=>value+1);
 };
 useEffect(()=>{
  if(!store.cartApiEnabled||store.cartLoading||store.cartError||store.cartAutoUpdatesPaused||!store.cart.length||busy.current)return;
  const coupon=confirmedCoupon;
  const wantsCoupon=!!coupon&&canonical(coupon)!==lastCouponAttempt.current&&!store.cartCouponCodes.some(value=>canonical(value)===canonical(coupon));
  const payload=address(),key=addressKey();
  const wantsShipping=SHIPPING_PREPARATION_ENABLED&&payload&&key!==lastAddressAttempt.current;
  if(!wantsCoupon&&!wantsShipping)return;
  if(!wantsCoupon)setShipping({state:'pending',message:'Calculating shipping...'});
  const timer=setTimeout(()=>{
   if(busy.current||!mounted.current)return;
   busy.current=true;
   void (async()=>{
    if(wantsCoupon&&coupon){
     lastCouponAttempt.current=canonical(coupon);setCouponBusy(true);setCouponMessage('Applying coupon...');
     try{await latest.current.store.applyCoupon(coupon);if(mounted.current)setCouponMessage('Coupon applied by WooCommerce.');}
     catch(error){if(mounted.current)setCouponMessage(error instanceof Error?error.message:'Coupon could not be applied.');}
     finally{if(mounted.current)setCouponBusy(false)}
    }else if(payload){
     lastAddressAttempt.current=key;setQuotedCart(null);setShipping({state:'loading',message:'Calculating shipping...'});
     try{
      const snapshot=await latest.current.store.updateCartAddresses(payload);
      if(snapshot.needsShipping!==false&&!(snapshot.shippingRates?.length))throw new Error('No shipping method is available for this delivery address. Please check the address or contact the store.');
      if(mounted.current&&addressKey()===key){setQuoteNeedsShipping(snapshot.needsShipping);setQuotedCart(latest.current.cartSignature);setShipping({state:'ready',message:snapshot.needsShipping===false?'No shipping required.':'Shipping and totals updated.'});}
     }catch(error){if(mounted.current&&addressKey()===key){setQuotedCart(null);setShipping({state:'error',message:error instanceof Error?error.message:'Shipping calculation failed. Please check your address.'});}}
    }
   })().finally(()=>{busy.current=false;if(mounted.current)setTick(value=>value+1)});
  },wantsCoupon?0:700);
  return()=>clearTimeout(timer);
 },[revision,tick,differentShipping,cartSignature,store.cartApiEnabled,store.cartLoading,store.cartError,store.cartAutoUpdatesPaused,confirmedCoupon,JSON.stringify(store.cartCouponCodes)]);
 const removeCoupon=async(code:string)=>{
  if(busy.current||store.cartLoading)return;busy.current=true;setConfirmedCoupon(null);setCouponBusy(true);
  try{await store.removeCoupon(code);lastCouponAttempt.current='';if(mounted.current)setCouponMessage('Coupon removed by WooCommerce.');}
  catch(error){if(mounted.current)setCouponMessage(error instanceof Error?error.message:'Coupon removal failed.');}
  finally{busy.current=false;if(mounted.current){setCouponBusy(false);setTick(value=>value+1)}}
 };
 const chooseShipping=async(packageId:number,rateId:string)=>{
  if(!quoted||busy.current||store.cartLoading)return;busy.current=true;setShipping({state:'loading',message:'Updating shipping...'});
  try{await store.selectShippingRate(packageId,rateId);if(mounted.current)setShipping({state:'ready',message:'Shipping and totals updated.'});}
  catch(error){if(mounted.current){setQuotedCart(null);setShipping({state:'error',message:error instanceof Error?error.message:'Shipping selection failed.'});}}
  finally{busy.current=false;if(mounted.current)setTick(value=>value+1)}
 };
 const connectionMessage=!store.cartSyncConfigured?'Shipping and coupons are unavailable in this build.':store.cartLoading&&!store.cartTotals?'Restoring your guest cart...':!store.cartApiEnabled?'Your items are saved locally. Shipping and coupons will be available after the guest cart reconnects.':store.cartAutoUpdatesPaused?'Cart restored safely. Review your items, then edit the address or confirm your coupon to continue.':'';
 const visibleShipping=store.cartError&&shipping.state!=='error'?{state:'error',message:'Shipping is unavailable until the cart is reconciled. '+store.cartError}:shipping;
 return {quoted,shipping:visibleShipping,shippingSelectionRequired,couponMessage,couponBusy,addressChanged,couponChanged,confirmCoupon,removeCoupon,chooseShipping,connectionMessage};
}

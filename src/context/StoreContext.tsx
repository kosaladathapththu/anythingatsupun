import type {GuestCartAddresses} from '../services/storeCartService';
import {readGuestCartRecords,synchronizeGuestCart,markCartMutationPending,confirmCartSnapshot,hasUnconfirmedCartChange,hasCartRecovery,restoreCartRecovery} from '../services/guestCartSync';
import {useLocation} from 'react-router-dom';
import {useQuery,useQueries} from '@tanstack/react-query';
import {createContext,useContext,useEffect,useMemo,useRef,useState} from 'react';
import {productPageOptions} from '../services/productService';
import {getPublishedCategories} from '../services/categoryService';
import type {CartLine,Product,CategoryNode,CartTotals,StoreCart,ShippingRate} from '../types/commerce';
import {cartApiEnabled as cartApiConfigured,addStoreCartItem,updateStoreCartItem,removeStoreCartItem,StoreCartError,updateStoreCartCustomer,selectStoreCartShippingRate,applyStoreCartCoupon,removeStoreCartCoupon} from '../services/storeCartService';
import {readCart,saveCart} from '../services/cartCheckoutService';
import {readWishlist,saveWishlist} from '../services/wishlistReviewService';
type CartItem=CartLine;
type CartFeedback={type:'success'|'error';message:string;productName?:string}|null;
type Store={cartAutoUpdatesPaused:boolean;acknowledgeCartRecovery:()=>void;cartCouponCodes:string[];updateCartAddresses:(addresses:GuestCartAddresses)=>Promise<StoreCart>;selectShippingRate:(packageId:number,rateId:string)=>Promise<StoreCart>;applyCoupon:(code:string)=>Promise<void>;removeCoupon:(code:string)=>Promise<void>;cartUnresolvedCount:number;cartSyncConfigured:boolean;cartSyncNotice:string;cartRecoveryAvailable:boolean;useLocalCart:()=>void;cartShippingRates:ShippingRate[];cartApiEnabled:boolean;cartLoading:boolean;cartError:string|null;reloadCart:()=>void;cartTotals:CartTotals|null;formatCartMoney:(amount:number)=>string;categories:CategoryNode[];categoriesLoading:boolean;categoriesError:string|null;reloadCategories:()=>void;products:Product[];productsLoading:boolean;productsError:string|null;reloadProducts:()=>void;cart:CartItem[];wishlist:number[];add:(p:Product,quantity?:number)=>Promise<void>;remove:(id:number|string)=>void;setQty:(id:number|string,q:number)=>void;toggleWish:(id:number)=>void;cartCount:number;subtotal:number;cartFeedback:CartFeedback;dismissCartFeedback:()=>void};
const C=createContext<Store|null>(null);
export function StoreProvider({children}:{children:React.ReactNode}){
 const [categories,setCategories]=useState<CategoryNode[]>([]);
 const [categoriesLoading,setCategoriesLoading]=useState(true);
 const [categoriesError,setCategoriesError]=useState<string|null>(null);
 const [categoryRevision,setCategoryRevision]=useState(0);
 const [products,setProducts]=useState<Product[]>([]);
 const [productsLoading,setProductsLoading]=useState(true);
 const [productsError,setProductsError]=useState<string|null>(null);

 const [cartAutoUpdatesPaused,setCartAutoUpdatesPaused]=useState(false);const localCartChosen=useRef(false);
 const [cartMode,setCartMode]=useState<'local'|'connecting'|'remote'>(cartApiConfigured?'connecting':'local');
 const cartApiEnabled=cartMode!=='local';
 const [cartSyncNotice,setCartSyncNotice]=useState('');const [cartRecoveryAvailable,setCartRecoveryAvailable]=useState(hasCartRecovery);const connectionGeneration=useRef(0);
 const [cartLoading,setCartLoading]=useState(cartApiConfigured);
 const [cartError,setCartError]=useState<string|null>(null);
 const [cartTotals,setCartTotals]=useState<CartTotals|null>(null);
 const [cartShippingRates,setCartShippingRates]=useState<ShippingRate[]>([]);
 const [cartCouponCodes,setCartCouponCodes]=useState<string[]>([]);
 const [remoteCount,setRemoteCount]=useState(0);
 const [cartRevision,setCartRevision]=useState(0);
 const cartBusy=useRef(cartApiConfigured);
 const cartRestored=useRef(false);
 const [cart,setCart]=useState<CartItem[]>([]);
 const [wishlist,setWishlist]=useState<number[]>(readWishlist);
 const {pathname}=useLocation();const catalogEnabled=pathname==='/'||pathname==='/cart';
 const catalog=useQuery({...productPageOptions({perPage:12}),enabled:catalogEnabled});
 let cartIds:number[]=[];try{const raw=JSON.parse(localStorage.getItem('aas-cart')||'[]');if(Array.isArray(raw))cartIds=raw.map(item=>Number(item.productId??item.id)).filter(id=>Number.isInteger(id)&&id>0)}catch{}
 const savedIds=[...new Set([...cartIds,...wishlist])].sort((a,b)=>a-b);
 const saved=useQueries({queries:Array.from({length:Math.ceil(savedIds.length/100)},(_,i)=>productPageOptions({include:savedIds.slice(i*100,(i+1)*100),perPage:100}))});
 const savedKey=JSON.stringify(saved.map(result=>({data:result.data,loading:result.isPending,error:result.error?.message})));
 useEffect(()=>{
  const items=[...new Map([...(catalog.data?.items||[]),...saved.flatMap(result=>result.data?.items||[])].map(p=>[p.id,p])).values()];
  setProducts(items);setProductsLoading((catalogEnabled&&catalog.isPending)||saved.some(result=>result.isPending));
  setProductsError(catalog.error?.message||saved.find(result=>result.error)?.error?.message||null);
  if((catalog.data||!catalogEnabled)&&!saved.some(result=>result.isPending||result.error)&&!cartApiEnabled&&!cartRestored.current){const restored=readCart(items);const current=cartRef.current;const next=[...current,...restored.filter(item=>!current.some(line=>line.product.id===item.product.id))];cartRef.current=next;setCart(next);cartRestored.current=true;}
 },[catalog.data,catalog.isPending,catalog.error,catalogEnabled,savedKey,cartApiEnabled]);
 const categoryQuery=useQuery({queryKey:['category-tree',categoryRevision],queryFn:getPublishedCategories});
 useEffect(()=>{setCategories(categoryQuery.data||[]);setCategoriesLoading(categoryQuery.isPending);setCategoriesError(categoryQuery.error?.message||null)},[categoryQuery.data,categoryQuery.isPending,categoryQuery.error]);
 const [cartFeedback,setCartFeedback]=useState<CartFeedback>(null);
 const cartRef=useRef(cart);
 const feedbackTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>saveWishlist(wishlist),[wishlist]);
 useEffect(()=>()=>{if(feedbackTimer.current)clearTimeout(feedbackTimer.current)},[]);
 const showFeedback=(feedback:Exclude<CartFeedback,null>)=>{setCartFeedback(feedback);if(feedbackTimer.current)clearTimeout(feedbackTimer.current);feedbackTimer.current=setTimeout(()=>setCartFeedback(null),3000)};
 const applyRemoteCart=(snapshot:StoreCart)=>{cartRef.current=snapshot.items;setCart(snapshot.items);setCartTotals(snapshot.totals);setCartShippingRates(snapshot.shippingRates||[]);setCartCouponCodes(snapshot.couponCodes||[]);setRemoteCount(snapshot.itemCount)};
 useEffect(()=>{
  if(!cartApiConfigured)return;
  let active=true;const generation=++connectionGeneration.current;cartBusy.current=true;setCartLoading(true);setCartError(null);setCartMode('connecting');
  synchronizeGuestCart().then(result=>{if(!active||generation!==connectionGeneration.current)return;applyRemoteCart(result.cart);setCartAutoUpdatesPaused(result.recovered);cartRestored.current=true;setCartMode('remote');setCartRecoveryAvailable(hasCartRecovery());setCartSyncNotice(result.recovered?'Cart restored without repeating the uncertain change. Review your items, then edit your delivery details or confirm a coupon to continue. Saved local items remain in the recovery backup.':'Connected to your WooCommerce guest cart.');}).catch(error=>{if(active&&generation===connectionGeneration.current){cartRestored.current=false;setCartMode('local');setCartTotals(null);setCartShippingRates([]);setCartError(error instanceof Error?error.message:'Unable to synchronize cart.');setCartSyncNotice('Local cart active. Saved items remain on this browser; server totals are unavailable.');setCartRecoveryAvailable(hasCartRecovery());}}).finally(()=>{if(active&&generation===connectionGeneration.current){cartBusy.current=false;setCartLoading(false)}});
  return()=>{active=false};
 },[cartRevision]);
 const remoteAction=async(operation:()=>Promise<StoreCart>,productName?:string)=>{
  if(cartMode!=='remote')throw new Error('Connect the WooCommerce cart before requesting shipping or discounts.');
  if(cartBusy.current)throw new Error('Please wait for the current cart request.');
  if(hasUnconfirmedCartChange())throw new Error('Reload the cart to reconcile the previous change before trying another update.');
  cartBusy.current=true;setCartLoading(true);setCartError(null);
  try{markCartMutationPending();const snapshot=await operation();confirmCartSnapshot(snapshot);applyRemoteCart(snapshot);setCartRecoveryAvailable(hasCartRecovery());return snapshot;}
  catch(error){setCartAutoUpdatesPaused(true);if(error instanceof StoreCartError&&error.cart)applyRemoteCart(error.cart);const message=error instanceof Error?error.message:'Unable to update your cart.';setCartError(message+' Reload to check the server; this change will not be automatically replayed.');setCartRecoveryAvailable(hasCartRecovery());showFeedback({type:'error',message,productName});throw error}
  finally{cartBusy.current=false;setCartLoading(false)}
 };
 const useLocalCart=()=>{
  if(cartBusy.current)return;
  localCartChosen.current=true;++connectionGeneration.current;if(hasCartRecovery())restoreCartRecovery();
  const fallback=readCart(products);cartRef.current=fallback;setCart(fallback);cartRestored.current=false;setCartMode('local');setCartTotals(null);setCartShippingRates([]);setCartError(null);setCartSyncNotice('Saved local backup active. Server totals are unavailable; checkout remains disabled.');
 };
 useEffect(()=>{const reconnect=()=>{if(cartApiConfigured&&!localCartChosen.current&&!cartBusy.current&&cartMode==='local')setCartRevision(value=>value+1)};window.addEventListener('online',reconnect);return()=>window.removeEventListener('online',reconnect)},[cartMode]);
 const previousPath=useRef(pathname);useEffect(()=>{const changed=previousPath.current!==pathname;previousPath.current=pathname;if(changed&&pathname==='/checkout'&&cartApiConfigured&&!localCartChosen.current&&!cartBusy.current&&cartMode==='local')setCartRevision(value=>value+1)},[pathname]);
 const formatCartMoney=(amount:number)=>cartApiEnabled&&cartTotals?new Intl.NumberFormat('en-LK',{style:'currency',currency:cartTotals.currencyCode,minimumFractionDigits:cartTotals.currencyMinorUnit,maximumFractionDigits:cartTotals.currencyMinorUnit}).format(amount):'Rs. '+amount.toLocaleString('en-LK',{minimumFractionDigits:2});
 const commitCart=(next:CartItem[])=>{
  const known=new Set([...cartRef.current,...next].map(item=>item.product.id));
  const unresolved=readGuestCartRecords().filter(item=>!known.has(item.productId));
  saveCart([...next.map(item=>({productId:item.product.id,quantity:item.qty})),...unresolved]);cartRef.current=next;setCart(next);
 };
 const value=useMemo(()=>({cartAutoUpdatesPaused,acknowledgeCartRecovery:()=>{if(cartMode==='remote'&&!cartBusy.current&&!hasUnconfirmedCartChange())setCartAutoUpdatesPaused(false)},cartCouponCodes,updateCartAddresses:(addresses:GuestCartAddresses)=>remoteAction(()=>updateStoreCartCustomer(addresses)),selectShippingRate:(packageId:number,rateId:string)=>remoteAction(()=>{if(!cartShippingRates.some(rate=>rate.packageId===packageId&&rate.id===rateId))throw new Error('Shipping method is no longer available. Recalculate shipping.');return selectStoreCartShippingRate(packageId,rateId)}),applyCoupon:async(code:string)=>{if(!code.trim()||code.trim().length>100)throw new Error('Enter a coupon code of at most 100 characters.');await remoteAction(()=>applyStoreCartCoupon(code))},removeCoupon:async(code:string)=>{if(!cartCouponCodes.includes(code))throw new Error('This coupon is no longer applied.');await remoteAction(()=>removeStoreCartCoupon(code))},cartUnresolvedCount:cartApiEnabled?0:readGuestCartRecords().filter(item=>!cart.some(line=>line.product.id===item.productId)).length,cartSyncConfigured:cartApiConfigured,cartSyncNotice,cartRecoveryAvailable,useLocalCart,cartShippingRates,cartApiEnabled,cartLoading,cartError,reloadCart:()=>{if(!cartBusy.current){localCartChosen.current=false;setCartRevision(value=>value+1)}},cartTotals,formatCartMoney,categories,categoriesLoading,categoriesError,reloadCategories:()=>setCategoryRevision(value=>value+1),products,productsLoading,productsError,reloadProducts:()=>{void catalog.refetch();saved.forEach(result=>void result.refetch())},cart,wishlist,add:async(p:Product,quantity=1)=>{if(cartApiEnabled){await remoteAction(()=>addStoreCartItem(p.id,quantity),p.name);showFeedback({type:'success',message:'Added to cart successfully!',productName:p.name});return;}if(!p.stock)throw new Error('This product is currently out of stock.');await new Promise<void>(resolve=>setTimeout(resolve,120));try{const amount=Math.max(1,Math.floor(quantity));const current=cartRef.current;const next=current.some(x=>x.product.id===p.id)?current.map(x=>x.product.id===p.id?{...x,qty:x.qty+amount}:x):[...current,{product:p,qty:amount}];commitCart(next);showFeedback({type:'success',message:'Added to cart successfully!',productName:p.name})}catch(error){showFeedback({type:'error',message:'Unable to add this item. Please try again.',productName:p.name});throw error}},remove:(id:number|string)=>{if(cartApiEnabled){const key=cartRef.current.find(item=>item.key===id||item.product.id===id)?.key||'';void remoteAction(()=>removeStoreCartItem(key)).catch(()=>{});return;}const next=cartRef.current.filter(x=>x.product.id!==id);commitCart(next)},setQty:(id:number|string,q:number)=>{if(cartApiEnabled){const key=cartRef.current.find(item=>item.key===id||item.product.id===id)?.key||'';void remoteAction(()=>updateStoreCartItem(key,q)).catch(()=>{});return;}const next=cartRef.current.map(x=>x.product.id===id?{...x,qty:Math.max(1,q)}:x);commitCart(next)},toggleWish:(id:number)=>setWishlist(w=>w.includes(id)?w.filter(x=>x!==id):[...w,id]),cartCount:cartApiEnabled?remoteCount:cart.reduce((a,x)=>a+x.qty,0),subtotal:cartApiEnabled?(cartTotals?.subtotal??0):cart.reduce((a,x)=>a+x.product.price*x.qty,0),cartFeedback,dismissCartFeedback:()=>setCartFeedback(null)}),[cartAutoUpdatesPaused,cartMode,cartCouponCodes,cartApiEnabled,cartSyncNotice,cartRecoveryAvailable,cartShippingRates,cart,cartLoading,cartError,cartTotals,remoteCount,wishlist,cartFeedback,categories,categoriesLoading,categoriesError,products,productsLoading,productsError]);
 return <C.Provider value={value}>{children}</C.Provider>
}
export const useStore=()=>{const v=useContext(C);if(!v)throw Error('Store missing');return v};

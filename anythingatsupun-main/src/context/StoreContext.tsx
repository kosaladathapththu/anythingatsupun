import {createContext,useContext,useEffect,useMemo,useRef,useState} from 'react';
import {getPublishedProducts} from '../services/productService';
import {getPublishedCategories} from '../services/categoryService';
import type {CartLine,Product,CategoryNode,CartTotals,StoreCart} from '../types/commerce';
import {cartApiEnabled,getStoreCart,addStoreCartItem,updateStoreCartItem,removeStoreCartItem,StoreCartError} from '../services/storeCartService';
import {readCart,saveCart} from '../services/cartCheckoutService';
import {readWishlist,saveWishlist} from '../services/wishlistReviewService';
type CartItem=CartLine;
type CartFeedback={type:'success'|'error';message:string;productName?:string}|null;
type Store={cartApiEnabled:boolean;cartLoading:boolean;cartError:string|null;reloadCart:()=>void;cartTotals:CartTotals|null;formatCartMoney:(amount:number)=>string;categories:CategoryNode[];categoriesLoading:boolean;categoriesError:string|null;reloadCategories:()=>void;products:Product[];productsLoading:boolean;productsError:string|null;reloadProducts:()=>void;cart:CartItem[];wishlist:number[];add:(p:Product,quantity?:number)=>Promise<void>;remove:(id:number|string)=>void;setQty:(id:number|string,q:number)=>void;toggleWish:(id:number)=>void;cartCount:number;subtotal:number;cartFeedback:CartFeedback;dismissCartFeedback:()=>void};
const C=createContext<Store|null>(null);
export function StoreProvider({children}:{children:React.ReactNode}){
 const [categories,setCategories]=useState<CategoryNode[]>([]);
 const [categoriesLoading,setCategoriesLoading]=useState(true);
 const [categoriesError,setCategoriesError]=useState<string|null>(null);
 const [categoryRevision,setCategoryRevision]=useState(0);
 const [products,setProducts]=useState<Product[]>([]);
 const [productsLoading,setProductsLoading]=useState(true);
 const [productsError,setProductsError]=useState<string|null>(null);
 const [revision,setRevision]=useState(0);
 const [cartLoading,setCartLoading]=useState(cartApiEnabled);
 const [cartError,setCartError]=useState<string|null>(null);
 const [cartTotals,setCartTotals]=useState<CartTotals|null>(null);
 const [remoteCount,setRemoteCount]=useState(0);
 const [cartRevision,setCartRevision]=useState(0);
 const cartBusy=useRef(cartApiEnabled);
 const cartRestored=useRef(false);
 const [cart,setCart]=useState<CartItem[]>([]);
 useEffect(()=>{
  let active=true;
  setProductsLoading(true);setProductsError(null);
  getPublishedProducts().then(items=>{
   if(!active)return;
   setProducts(items);
   if(!cartApiEnabled&&!cartRestored.current){const restored=readCart(items);const current=cartRef.current;const next=[...current,...restored.filter(item=>!current.some(line=>line.product.id===item.product.id))];cartRef.current=next;setCart(next);cartRestored.current=true;}
  }).catch(error=>{if(active){setProducts([]);setProductsError(error instanceof Error?error.message:'Unable to load products.')}}).finally(()=>{if(active)setProductsLoading(false)});
  return()=>{active=false};
 },[revision]);
 useEffect(()=>{
  let active=true;setCategoriesLoading(true);setCategoriesError(null);
  getPublishedCategories().then(items=>{if(active)setCategories(items)}).catch(error=>{if(active){setCategories([]);setCategoriesError(error instanceof Error?error.message:'Unable to load categories.')}}).finally(()=>{if(active)setCategoriesLoading(false)});
  return()=>{active=false};
 },[categoryRevision]);
 const [wishlist,setWishlist]=useState<number[]>(readWishlist);
 const [cartFeedback,setCartFeedback]=useState<CartFeedback>(null);
 const cartRef=useRef(cart);
 const feedbackTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>saveWishlist(wishlist),[wishlist]);
 useEffect(()=>()=>{if(feedbackTimer.current)clearTimeout(feedbackTimer.current)},[]);
 const showFeedback=(feedback:Exclude<CartFeedback,null>)=>{setCartFeedback(feedback);if(feedbackTimer.current)clearTimeout(feedbackTimer.current);feedbackTimer.current=setTimeout(()=>setCartFeedback(null),3000)};
 const applyRemoteCart=(snapshot:StoreCart)=>{cartRef.current=snapshot.items;setCart(snapshot.items);setCartTotals(snapshot.totals);setRemoteCount(snapshot.itemCount)};
 useEffect(()=>{
  if(!cartApiEnabled)return;
  let active=true;cartBusy.current=true;setCartLoading(true);setCartError(null);
  getStoreCart().then(snapshot=>{if(active)applyRemoteCart(snapshot)}).catch(error=>{if(active)setCartError(error instanceof Error?error.message:'Unable to load your cart.')}).finally(()=>{if(active){cartBusy.current=false;setCartLoading(false)}});
  return()=>{active=false};
 },[cartRevision]);
 const remoteAction=async(operation:()=>Promise<StoreCart>,productName?:string)=>{
  if(cartBusy.current)throw new Error('Please wait for the current cart request.');
  cartBusy.current=true;setCartLoading(true);setCartError(null);
  try{applyRemoteCart(await operation())}
  catch(error){if(error instanceof StoreCartError&&error.cart)applyRemoteCart(error.cart);const message=error instanceof Error?error.message:'Unable to update your cart.';setCartError(message);showFeedback({type:'error',message,productName});throw error}
  finally{cartBusy.current=false;setCartLoading(false)}
 };
 const formatCartMoney=(amount:number)=>cartApiEnabled&&cartTotals?new Intl.NumberFormat('en-LK',{style:'currency',currency:cartTotals.currencyCode,minimumFractionDigits:cartTotals.currencyMinorUnit,maximumFractionDigits:cartTotals.currencyMinorUnit}).format(amount):'Rs. '+amount.toLocaleString('en-LK',{minimumFractionDigits:2});
 const commitCart=(next:CartItem[])=>{saveCart(next.map(item=>({productId:item.product.id,quantity:item.qty})));cartRef.current=next;setCart(next)};
 const value=useMemo(()=>({cartApiEnabled,cartLoading,cartError,reloadCart:()=>{if(!cartBusy.current)setCartRevision(value=>value+1)},cartTotals,formatCartMoney,categories,categoriesLoading,categoriesError,reloadCategories:()=>setCategoryRevision(value=>value+1),products,productsLoading,productsError,reloadProducts:()=>setRevision(value=>value+1),cart,wishlist,add:async(p:Product,quantity=1)=>{if(cartApiEnabled){await remoteAction(()=>addStoreCartItem(p.id,quantity),p.name);showFeedback({type:'success',message:'Added to cart successfully!',productName:p.name});return;}if(!p.stock)throw new Error('This product is currently out of stock.');await new Promise<void>(resolve=>setTimeout(resolve,120));try{const amount=Math.max(1,Math.floor(quantity));const current=cartRef.current;const next=current.some(x=>x.product.id===p.id)?current.map(x=>x.product.id===p.id?{...x,qty:x.qty+amount}:x):[...current,{product:p,qty:amount}];commitCart(next);showFeedback({type:'success',message:'Added to cart successfully!',productName:p.name})}catch(error){showFeedback({type:'error',message:'Unable to add this item. Please try again.',productName:p.name});throw error}},remove:(id:number|string)=>{if(cartApiEnabled){const key=cartRef.current.find(item=>item.key===id||item.product.id===id)?.key||'';void remoteAction(()=>removeStoreCartItem(key)).catch(()=>{});return;}const next=cartRef.current.filter(x=>x.product.id!==id);commitCart(next)},setQty:(id:number|string,q:number)=>{if(cartApiEnabled){const key=cartRef.current.find(item=>item.key===id||item.product.id===id)?.key||'';void remoteAction(()=>updateStoreCartItem(key,q)).catch(()=>{});return;}const next=cartRef.current.map(x=>x.product.id===id?{...x,qty:Math.max(1,q)}:x);commitCart(next)},toggleWish:(id:number)=>setWishlist(w=>w.includes(id)?w.filter(x=>x!==id):[...w,id]),cartCount:cartApiEnabled?remoteCount:cart.reduce((a,x)=>a+x.qty,0),subtotal:cartApiEnabled?(cartTotals?.subtotal??0):cart.reduce((a,x)=>a+x.product.price*x.qty,0),cartFeedback,dismissCartFeedback:()=>setCartFeedback(null)}),[cart,cartLoading,cartError,cartTotals,remoteCount,wishlist,cartFeedback,categories,categoriesLoading,categoriesError,products,productsLoading,productsError]);
 return <C.Provider value={value}>{children}</C.Provider>
}
export const useStore=()=>{const v=useContext(C);if(!v)throw Error('Store missing');return v};

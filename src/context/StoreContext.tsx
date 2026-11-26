import {createContext,useContext,useEffect,useMemo,useRef,useState} from 'react';
import {getPublishedProducts} from '../services/productService';
import {getPublishedCategories} from '../services/categoryService';
import type {CartLine,Product,CategoryNode} from '../types/commerce';
import {readCart,saveCart} from '../services/cartCheckoutService';
import {readWishlist,saveWishlist} from '../services/wishlistReviewService';
type CartItem=CartLine;
type Store={categories:CategoryNode[];products:Product[];productsLoading:boolean;productsError:string|null;reloadProducts:()=>void;cart:CartItem[];wishlist:number[];add:(p:Product)=>void;remove:(id:number)=>void;setQty:(id:number,q:number)=>void;toggleWish:(id:number)=>void;cartCount:number;subtotal:number};
const C=createContext<Store|null>(null);
export function StoreProvider({children}:{children:React.ReactNode}){
 const [products,setProducts]=useState<Product[]>([]);
 const [categories,setCategories]=useState<CategoryNode[]>([]);
 const [productsLoading,setProductsLoading]=useState(true);
 const [productsError,setProductsError]=useState<string|null>(null);
 const [revision,setRevision]=useState(0);
 const [cartHydrated,setCartHydrated]=useState(false);
 const restored=useRef(false);
 const [cart,setCart]=useState<CartItem[]>([]);
 useEffect(()=>{
  let active=true;setProductsLoading(true);setProductsError(null);
  Promise.all([getPublishedProducts(),getPublishedCategories()]).then(([items,terms])=>{
   if(!active)return;setProducts(items);setCategories(terms);
   if(!restored.current){const saved=readCart(items);setCart(current=>[...current,...saved.filter(item=>!current.some(line=>line.product.id===item.product.id))]);restored.current=true;setCartHydrated(true);}
  }).catch(error=>{if(active){setProducts([]);setProductsError(error instanceof Error?error.message:'Unable to load products.')}}).finally(()=>{if(active)setProductsLoading(false)});
  return()=>{active=false};
 },[revision]);
 const [wishlist,setWishlist]=useState<number[]>(readWishlist);
 useEffect(()=>{if(cartHydrated)saveCart(cart.map(item=>({productId:item.product.id,quantity:item.qty})))},[cart,cartHydrated]);
 useEffect(()=>saveWishlist(wishlist),[wishlist]);
 const value=useMemo(()=>({products,categories,productsLoading,productsError,reloadProducts:()=>setRevision(value=>value+1),cart,wishlist,add:(p:Product)=>setCart(c=>c.some(x=>x.product.id===p.id)?c.map(x=>x.product.id===p.id?{...x,qty:x.qty+1}:x):[...c,{product:p,qty:1}]),remove:(id:number)=>setCart(c=>c.filter(x=>x.product.id!==id)),setQty:(id:number,q:number)=>setCart(c=>c.map(x=>x.product.id===id?{...x,qty:Math.max(1,q)}:x)),toggleWish:(id:number)=>setWishlist(w=>w.includes(id)?w.filter(x=>x!==id):[...w,id]),cartCount:cart.reduce((a,x)=>a+x.qty,0),subtotal:cart.reduce((a,x)=>a+x.product.price*x.qty,0)}),[cart,wishlist,products,categories,productsLoading,productsError]);
 return <C.Provider value={value}>{children}</C.Provider>
}
export const useStore=()=>{const v=useContext(C);if(!v)throw Error('Store missing');return v};

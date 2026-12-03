import {wooCategorySlug} from '../config/categorySlugs';
import {storeApiUrl,resolveStoreImage} from '../config/api';
import type {Product} from '../types/commerce';
export interface ProductQuery { categorySlug?:string; subcategorySlug?:string; search?:string; onSale?:boolean; inStock?:boolean; orderBy?:'date'|'price'|'rating'; order?:'asc'|'desc'; signal?:AbortSignal }
export interface ProductRepository {getPublishedProducts(query?:ProductQuery):Promise<Product[]>;getProductById(id:number):Promise<Product|null>}
interface WooProduct {
 id:number;name:string;sku:string;description:string;short_description:string;
 permalink?:string;variations?:Array<{id:number;attributes:Array<{name:string;value:string}>}>;
 prices:{price:string;regular_price:string;currency_minor_unit:number;currency_code?:string;currency_symbol?:string};
 images:Array<{src:string}>;categories:Array<{id:number;name:string;slug:string}>;
 brands?:Array<{name:string}>;attributes?:Array<{name:string;terms:Array<{name:string}>}>;
 is_in_stock:boolean;average_rating:string;has_options:boolean;
}
const text=(html:string)=>{const element=document.createElement('div');element.innerHTML=html;return element.textContent?.trim()||''};
export function mapWooProduct(item:WooProduct):Product {
 if(!item||!Number.isInteger(item.id)||!item.name||!item.prices||!/^\d+$/.test(item.prices.price)||!Number.isInteger(item.prices.currency_minor_unit)||item.prices.currency_minor_unit<0||item.prices.currency_minor_unit>6||(item.prices.currency_code&&item.prices.currency_code!=='LKR'))throw new Error('Invalid product data received from the store.');
 const divisor=10**item.prices.currency_minor_unit;
 const price=Number(item.prices.price)/divisor;
 const regular=Number(item.prices.regular_price)/divisor;
 const images=(item.images||[]).map(image=>resolveStoreImage(image.src));
 const categories=item.categories||[];
 return {id:item.id,permalink:item.permalink,variations:item.variations,currencyCode:item.prices.currency_code||'LKR',currencyMinorUnit:item.prices.currency_minor_unit,name:text(item.name),sku:item.sku||'',price,originalPrice:regular>price?regular:undefined,image:images[0]||'/assets/products.svg',images,categories,category:categories[0]?.slug||'',subcategory:categories[1]?.slug,
 brand:text(item.brands?.[0]?.name||item.attributes?.find(attribute=>/^(brand|pa_brand)$/i.test(attribute.name))?.terms[0]?.name||''),stock:item.is_in_stock===true,rating:Number(item.average_rating)||0,options:item.has_options,description:text(item.description||item.short_description||'')};
}
export async function storeRequest(path:string,signal?:AbortSignal):Promise<Response> {
 const response=await fetch(storeApiUrl(path),{headers:{Accept:'application/json'},signal:signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)});
 if(import.meta.env.PROD&&response.url&&new URL(response.url).protocol!=='https:')throw new Error('The Store API redirected to an insecure URL.');
 if(!response.ok&&response.status!==404)throw new Error('Store request failed ('+response.status+'). Please try again.');
 return response;
}
export async function storeCollection<T>(path:string,signal?:AbortSignal):Promise<T[]> {
 const items:T[]=[];
 let previousPage='';
 for(let page=1;;page++){
  const response=await storeRequest(path+(path.includes('?')?'&':'?')+'per_page=100&page='+page,signal);
  if(!response.ok)throw new Error('Store collection was not found.');
  const data:unknown=await response.json();
  if(!Array.isArray(data))throw new Error('Invalid store response.');
  const fingerprint=JSON.stringify(data);
  if(data.length&&fingerprint===previousPage)throw new Error('The Store API repeated a page of results.');
  previousPage=fingerprint;
  items.push(...data);
  const header=response.headers.get('X-WP-TotalPages');
  const totalPages=header===null?null:Number(header);
  if(totalPages!==null&&(!Number.isInteger(totalPages)||totalPages<0))throw new Error('Invalid Store API pagination.');
  if(totalPages!==null?page>=totalPages:data.length<100)break;
  if(!data.length||page>=1000)throw new Error('Unable to retrieve the complete store collection.');
 }
 return items;
}
class WooCommerceProductRepository implements ProductRepository {
 async getPublishedProducts(query:ProductQuery={}):Promise<Product[]> {
  const params=new URLSearchParams({orderby:query.orderBy||'id',order:query.order||'asc'});
  if(query.search?.trim())params.set('search',query.search.trim());
  const category=query.subcategorySlug||query.categorySlug;
  if(category){
   // Store API category filters use numeric term IDs, including for legacy menu URLs.
   const terms=await storeCollection<{id:number;slug:string}>('products/categories',query.signal);
   const term=terms.find(item=>item.slug===wooCategorySlug(category));
   if(!term)return [];
   params.set('category',String(term.id));
  }
  if(query.onSale)params.set('on_sale','true');
  if(query.inStock)params.set('stock_status[]','instock');
  return (await storeCollection<WooProduct>('products?'+params,query.signal)).map(mapWooProduct);
 }
 async getProductById(id:number):Promise<Product|null>{
  if(!Number.isInteger(id)||id<=0)return null;
  const response=await storeRequest('products/'+id);
  return response.status===404?null:mapWooProduct(await response.json());
 }
}
const productRepository:ProductRepository=new WooCommerceProductRepository();
export const getPublishedProducts=(query?:ProductQuery)=>productRepository.getPublishedProducts(query);
export const getProductById=(id:number)=>productRepository.getProductById(id);

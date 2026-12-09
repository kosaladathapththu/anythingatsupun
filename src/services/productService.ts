import {catalogQueryClient} from './queryClient';
import {wooCategorySlug} from '../config/categorySlugs';
import {storeApiUrl,resolveStoreImage} from '../config/api';
import type {Product} from '../types/commerce';
export interface ProductQuery { categorySlug?:string; subcategorySlug?:string; search?:string; onSale?:boolean; inStock?:boolean; page?:number;perPage?:number;include?:number[];categorySlugs?:string[];brandIds?:number[];maxPrice?:number;rating?:number;orderBy?:'id'|'date'|'price'|'rating'; order?:'asc'|'desc'; signal?:AbortSignal }
export interface ProductRepository {getPublishedProducts(query?:ProductQuery):Promise<Product[]>;getProductById(id:number):Promise<Product|null>}
interface WooProduct {
 id:number;name:string;sku:string;description:string;short_description:string;
 permalink?:string;variations?:Array<{id:number;attributes:Array<{name:string;value:string}>}>;
 prices:{price:string;regular_price:string;currency_minor_unit:number;currency_code?:string;currency_symbol?:string};
 images:Array<{src:string;thumbnail?:string;srcset?:string}>;categories:Array<{id:number;name:string;slug:string}>;
 brands?:Array<{name:string}>;attributes?:Array<{name:string;terms:Array<{name:string}>}>;
 is_in_stock:boolean;average_rating:string;has_options:boolean;
}
const text=(html:string)=>{const element=document.createElement('template');element.innerHTML=html||'';return element.content.textContent?.trim()||''};
export function mapWooProduct(item:WooProduct):Product {
 if(!item||!Number.isInteger(item.id)||!item.name||!item.prices||!/^\d+$/.test(item.prices.price)||!Number.isInteger(item.prices.currency_minor_unit)||item.prices.currency_minor_unit<0||item.prices.currency_minor_unit>6||(item.prices.currency_code&&item.prices.currency_code!=='LKR'))throw new Error('Invalid product data received from the store.');
 const divisor=10**item.prices.currency_minor_unit;
 const price=Number(item.prices.price)/divisor;
 const regular=Number(item.prices.regular_price)/divisor;
 const images=(item.images||[]).map(image=>resolveStoreImage(image.src));
 const categories=item.categories||[];
 return {id:item.id,permalink:item.permalink,variations:item.variations,currencyCode:item.prices.currency_code||'LKR',currencyMinorUnit:item.prices.currency_minor_unit,name:text(item.name),sku:item.sku||'',price,originalPrice:regular>price?regular:undefined,image:images[0]||'/assets/products.svg',images,thumbnail:resolveStoreImage(item.images?.[0]?.thumbnail||item.images?.[0]?.src),imageSrcSet:(item.images?.[0]?.srcset||'').split(',').map(part=>{const [url,size]=part.trim().split(/\s+/);return /^\d+w$/.test(size||'')?resolveStoreImage(url)+' '+size:''}).filter(Boolean).join(', '),categories,category:categories[0]?.slug||'',subcategory:categories[1]?.slug,
 brand:text(item.brands?.[0]?.name||item.attributes?.find(attribute=>/^(brand|pa_brand)$/i.test(attribute.name))?.terms[0]?.name||''),stock:item.is_in_stock===true,rating:Number(item.average_rating)||0,options:item.has_options,description:text(item.description||item.short_description||''),descriptionHtml:item.description||'',shortDescriptionHtml:item.short_description||''};
}
export async function storeRequest(path:string,signal?:AbortSignal):Promise<Response> {
 try{
  const response=await fetch(storeApiUrl(path),{headers:{Accept:'application/json'},signal:signal?AbortSignal.any([signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000)});
  if(import.meta.env.PROD&&response.url&&new URL(response.url).protocol!=='https:')throw new Error('The Store API redirected to an insecure URL.');
  if(!response.ok&&response.status!==404)throw new Error('Store request failed ('+response.status+'). Please try again.');
  return response;
 }catch(error){if(signal?.aborted)throw error;if(error instanceof DOMException&&error.name==='TimeoutError')throw new Error('The store took too long to respond. Please try again.');throw error;}
}
export async function storeCollection<T>(path:string,signal?:AbortSignal):Promise<T[]> {
 // Small taxonomy collections only. Product lists always request one server page.
 const items:T[]=[];let previousPage='';
 for(let page=1;page<=100;page++){
  const response=await storeRequest(path+(path.includes('?')?'&':'?')+'per_page=100&page='+page,signal);
  if(!response.ok)throw new Error('Store collection was not found.');
  const data:unknown=await response.json();if(!Array.isArray(data))throw new Error('Invalid store response.');
  const fingerprint=JSON.stringify(data);if(data.length&&fingerprint===previousPage)throw new Error('The Store API repeated a page of results.');previousPage=fingerprint;
  items.push(...data);const total=response.headers.get('X-WP-TotalPages');
  if(total!==null&&(!Number.isInteger(Number(total))||Number(total)<0))throw new Error('Invalid Store API pagination.');
  if(total!==null?page>=Number(total):data.length<100)return items;
 }
 throw new Error('Unable to retrieve store categories.');
}
export interface CategoryTerm {id:number;slug:string;name:string;parent:number;description:string;count:number;image:{src:string}|null}
export const getCategoryTerms=()=>catalogQueryClient.fetchQuery({queryKey:['category-terms'],staleTime:15*60_000,queryFn:({signal})=>storeCollection<CategoryTerm>('products/categories',signal)});
export interface BrandTerm {id:number;name:string;count:number}
export const getBrandTerms=()=>catalogQueryClient.fetchQuery({queryKey:['brand-terms'],staleTime:15*60_000,queryFn:({signal})=>storeCollection<BrandTerm>('products/brands',signal)});
async function productParams(query:ProductQuery){
 const params=new URLSearchParams();
 if(query.search?.trim())params.set('search',query.search.trim());
 const slugs=query.subcategorySlug?[query.subcategorySlug]:query.categorySlugs|| (query.categorySlug?[query.categorySlug]:[]);
 if(slugs.length){const terms=await getCategoryTerms();const ids=slugs.map(slug=>terms.find(term=>term.slug===wooCategorySlug(slug))?.id).filter((id):id is number=>id!==undefined);if(!ids.length)return null;params.set('category',ids.join(','));}
 if(query.onSale)params.set('on_sale','true');if(query.inStock)params.set('stock_status[]','instock');
 if(query.brandIds?.length)params.set('brand',query.brandIds.join(','));
 if(query.maxPrice!==undefined)params.set('max_price',String(Math.round(query.maxPrice*100)));
 if(query.rating)params.set('rating',String(query.rating));
 if(query.include?.length)params.set('include',query.include.join(','));
 return params;
}
export interface ProductPage {items:Product[];total:number;totalPages:number}
export async function fetchProductPage(query:ProductQuery={}):Promise<ProductPage>{
 const params=await productParams(query);if(!params)return {items:[],total:0,totalPages:0};
 const perPage=Math.min(100,Math.max(1,query.perPage||12));
 params.set('per_page',String(perPage));params.set('page',String(query.page||1));params.set('orderby',query.orderBy||'id');params.set('order',query.order||'asc');
 const response=await storeRequest('products?'+params,query.signal);if(!response.ok)throw new Error('Product page was not found.');
 const data:unknown=await response.json();if(!Array.isArray(data))throw new Error('Invalid store response.');
 const total=Number(response.headers.get('X-WP-Total')),totalPages=Number(response.headers.get('X-WP-TotalPages'));
 if(!Number.isInteger(total)||total<0||!Number.isInteger(totalPages)||totalPages<0||response.headers.get('X-WP-Total')===null||response.headers.get('X-WP-TotalPages')===null)throw new Error('Product pagination headers are unavailable. Expose X-WP-Total and X-WP-TotalPages in staging CORS.');
 return {items:data.map(mapWooProduct),total,totalPages};
}
export const productPageOptions=(query:ProductQuery={})=>{const {signal:_,...key}=query;return {queryKey:['product-page',key],queryFn:({signal}:{signal:AbortSignal})=>fetchProductPage({...key,signal})}};
export const getPublishedProducts=async(query:ProductQuery={})=>(await catalogQueryClient.fetchQuery(productPageOptions(query))).items;
export const productDetailOptions=(id:number)=>({queryKey:['product',id],queryFn:async({signal}:{signal:AbortSignal})=>{
 if(!Number.isInteger(id)||id<=0)return null;const response=await storeRequest('products/'+id,signal);return response.status===404?null:mapWooProduct(await response.json());
}});
export const getProductById=(id:number)=>catalogQueryClient.fetchQuery(productDetailOptions(id));
export interface CatalogFacets {maxPrice:number;brands:Array<{id:number;name:string;count:number}>}
export async function fetchCatalogFacets(query:ProductQuery,signal?:AbortSignal):Promise<CatalogFacets>{
 const params=await productParams(query);if(!params)return {maxPrice:0,brands:[]};
 params.set('calculate_price_range','true');params.set('calculate_taxonomy_counts[]','product_brand');
 const [response,terms]=await Promise.all([storeRequest('products/collection-data?'+params,signal),getBrandTerms()]);
 if(!response.ok)throw new Error('Product filter data was not found.');
 const data=await response.json();if(!data||!Array.isArray(data.taxonomy_counts))throw new Error('Invalid product filter data.');
 const counts=new Map<number,number>(data.taxonomy_counts.map((item:{term:number;count:number})=>[item.term,item.count]));
 return {maxPrice:data.price_range?Number(data.price_range.max_price)/10**data.price_range.currency_minor_unit:0,brands:terms.filter(term=>(counts.get(term.id)||0)>0).map(term=>({...term,count:counts.get(term.id)!}))};
}

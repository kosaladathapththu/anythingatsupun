import {apiConfig} from '../config/api';
import type {Product} from '../types/commerce';
export interface ProductQuery { categorySlug?:string; subcategorySlug?:string; search?:string }
export interface ProductRepository {getPublishedProducts(query?:ProductQuery):Promise<Product[]>;getProductById(id:number):Promise<Product|null>}
interface WooProduct {
 id:number;name:string;sku:string;description:string;short_description:string;
 prices:{price:string;regular_price:string;currency_minor_unit:number};
 images:Array<{src:string}>;categories:Array<{id:number;name:string;slug:string}>;
 brands?:Array<{name:string}>;attributes?:Array<{name:string;terms:Array<{name:string}>}>;
 is_in_stock:boolean;average_rating:string;has_options:boolean;
}
const text=(html:string)=>{const element=document.createElement('div');element.innerHTML=html;return element.textContent?.trim()||''};
export function mapWooProduct(item:WooProduct):Product {
 if(!Number.isInteger(item.id)||!item.name||!item.prices||!/^\d+$/.test(item.prices.price)||!Number.isInteger(item.prices.currency_minor_unit))throw new Error('Invalid product data received from the store.');
 const divisor=10**item.prices.currency_minor_unit;
 const price=Number(item.prices.price)/divisor;
 const regular=Number(item.prices.regular_price)/divisor;
 const images=(item.images||[]).map(image=>image.src).filter(Boolean).map(src=>import.meta.env.PROD?src.replace(/^http:/,'https:'):src);
 const categories=item.categories||[];
 return {id:item.id,name:text(item.name),sku:item.sku||'',price,originalPrice:regular>price?regular:undefined,image:images[0]||'/assets/products.svg',images,categories,category:categories[0]?.slug||'',subcategory:categories[1]?.slug,
 brand:text(item.brands?.[0]?.name||item.attributes?.find(attribute=>/^(brand|pa_brand)$/i.test(attribute.name))?.terms[0]?.name||''),stock:item.is_in_stock===true,rating:Number(item.average_rating)||0,options:item.has_options,description:text(item.description||item.short_description||'')};
}
export async function storeRequest(path:string):Promise<Response> {
 const base=apiConfig.wooCommerceStoreApiBaseUrl;
 if(!base)throw new Error('Product API is not configured.');
 if(import.meta.env.PROD&&!/^\/(?!\/)/.test(base)&&!base.startsWith('https://'))throw new Error('The production product API must use HTTPS.');
 const response=await fetch(base+'/'+path,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(15000)});
 if(!response.ok&&response.status!==404)throw new Error('Store request failed ('+response.status+'). Please try again.');
 return response;
}
export async function storeCollection<T>(path:string):Promise<T[]> {
 const items:T[]=[];
 for(let page=1;;page++){
  const response=await storeRequest(path+(path.includes('?')?'&':'?')+'per_page=100&page='+page);
  if(!response.ok)throw new Error('Store collection was not found.');
  const data:unknown=await response.json();
  if(!Array.isArray(data))throw new Error('Invalid store response.');
  items.push(...data);
  const totalPages=Number(response.headers.get('X-WP-TotalPages'));
  if(totalPages?page>=totalPages:data.length<100)break;
 }
 return items;
}
class WooCommerceProductRepository implements ProductRepository {
 async getPublishedProducts(query:ProductQuery={}):Promise<Product[]> {
  const items=(await storeCollection<WooProduct>('products')).map(mapWooProduct);
  const search=query.search?.trim().toLowerCase();
  return items.filter(product=>(!query.categorySlug||product.categories?.some(category=>category.slug===query.categorySlug))&&(!query.subcategorySlug||product.categories?.some(category=>category.slug===query.subcategorySlug))&&(!search||(product.name+' '+product.brand).toLowerCase().includes(search)));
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

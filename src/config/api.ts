const clean=(value:string|undefined)=>value?.trim().replace(/\/+$/,'')||'';
const developmentBase=clean(import.meta.env.VITE_WOOCOMMERCE_STORE_API_BASE_URL);
export const apiConfig=Object.freeze({
 wordpressBaseUrl:clean(import.meta.env.VITE_WORDPRESS_API_BASE_URL),
 // Production has an explicit override, so .env.local's Vite proxy cannot leak into a deploy.
 wooCommerceStoreApiBaseUrl:import.meta.env.PROD
  ? clean(import.meta.env.VITE_WOOCOMMERCE_STORE_API_PRODUCTION_BASE_URL)||(/^https:\/\//i.test(developmentBase)?developmentBase:'')
  : developmentBase,
 wooCommerceMediaBaseUrl:import.meta.env.PROD
  ? clean(import.meta.env.VITE_WOOCOMMERCE_MEDIA_PRODUCTION_BASE_URL)||(/^https:\/\//i.test(clean(import.meta.env.VITE_WOOCOMMERCE_MEDIA_BASE_URL))?clean(import.meta.env.VITE_WOOCOMMERCE_MEDIA_BASE_URL):'')
  : clean(import.meta.env.VITE_WOOCOMMERCE_MEDIA_BASE_URL),
});
export const hasWordPressApi=()=>Boolean(apiConfig.wordpressBaseUrl);
export const hasWooCommerceStoreApi=()=>Boolean(apiConfig.wooCommerceStoreApiBaseUrl);
export function storeApiUrl(path:string):URL {
 const base=apiConfig.wooCommerceStoreApiBaseUrl;
 if(!base)throw new Error(import.meta.env.PROD?'Configure an HTTPS production Store API URL.':'Product API is not configured.');
 let url:URL;
 try {url=new URL(base+'/',window.location.origin);} catch {throw new Error('Invalid Store API URL.');}
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.search||url.hash)throw new Error('Invalid Store API URL.');
 if(import.meta.env.PROD&&(url.protocol!=='https:'||!/^https:\/\//i.test(base)))throw new Error('The production Store API must use an absolute HTTPS URL.');
 return new URL(path,url);
}
export const productImagePlaceholder='/assets/products.svg';
export function resolveStoreImage(source:string|undefined):string {
 if(!source?.trim())return productImagePlaceholder;
 try {
  const mediaBase=apiConfig.wooCommerceMediaBaseUrl;
  const apiBase=apiConfig.wooCommerceStoreApiBaseUrl;
  const base=mediaBase||(/^https?:\/\//i.test(apiBase)?new URL(apiBase).origin:'');
  // Relative media paths must resolve against the backend, never Vite's /store-api path.
  const url=base?new URL(source,new URL(base+'/',window.location.origin)):new URL(source);
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password)return productImagePlaceholder;
  if(import.meta.env.PROD&&url.protocol!=='https:'){
   // Upgrade only when the operator explicitly configured HTTPS media on this host.
   if(!mediaBase)return productImagePlaceholder;
   const secureBase=new URL(mediaBase);
   if(secureBase.protocol!=='https:'||secureBase.hostname!==url.hostname)return productImagePlaceholder;
   url.protocol='https:';url.port=secureBase.port;
  }
  return url.href;
 } catch {return productImagePlaceholder;}
}

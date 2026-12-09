// Build-time guard only; this module never contacts a backend.
export function validateProductionBuild(env){
 const required=['VITE_WORDPRESS_API_BASE_URL','VITE_WOOCOMMERCE_STORE_API_PRODUCTION_BASE_URL','VITE_WOOCOMMERCE_MEDIA_PRODUCTION_BASE_URL','VITE_WOOCOMMERCE_CART_API_BASE_URL'];
 for(const key of required)if(!env[key]?.trim())throw new Error('Production configuration incomplete: '+key+'. Configure .env.release.local after backend approval.');
 for(const [key,value] of Object.entries(env)){
  if(!key.startsWith('VITE_')||!/(?:URL|ENDPOINT)$/.test(key)||!value?.trim())continue;
  let url;try{url=new URL(value);}catch{throw new Error('Production requires an absolute HTTPS URL: '+key);}
  if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||/(?:^|[.-])(?:staging|stage|localhost)(?:[.-]|$)/i.test(url.hostname)||url.hostname.endsWith('.test')||/^127\./.test(url.hostname))throw new Error('Unsafe production URL: '+key);
 }
 const api=new URL(env.VITE_WOOCOMMERCE_STORE_API_PRODUCTION_BASE_URL);
 const cart=new URL(env.VITE_WOOCOMMERCE_CART_API_BASE_URL);
 if(api.origin!==cart.origin||api.pathname.replace(/\/$/,'')!=='/wp-json/wc/store/v1'||cart.pathname.replace(/\/$/,'')!==api.pathname.replace(/\/$/,''))throw new Error('Production catalog and cart must use the same WooCommerce Store API.');
 if(new URL(env.VITE_WORDPRESS_API_BASE_URL).origin!==api.origin)throw new Error('Production WordPress and cart origins must match.');
 if(env.VITE_WOOCOMMERCE_SHIPPING_PREPARATION_ENABLED==='true')throw new Error('Production shipping activation requires a reviewed district mapping and live rate test.');
 if(env.VITE_WOOCOMMERCE_CART_ENABLED!=='false')throw new Error('Production cart activation requires a separate reviewed launch change.');
}

/// <reference types="vite/client" />

interface ImportMetaEnv {
 readonly VITE_WOOCOMMERCE_SHIPPING_PREPARATION_ENABLED?:string;
 readonly VITE_WORDPRESS_API_BASE_URL?:string;
 readonly VITE_WOOCOMMERCE_CART_ENABLED?:string;
 readonly VITE_WOOCOMMERCE_CART_API_BASE_URL?:string;
 readonly VITE_WOOCOMMERCE_STORE_API_BASE_URL?:string;
 readonly VITE_WOOCOMMERCE_STORE_API_PRODUCTION_BASE_URL?:string;
 readonly VITE_WOOCOMMERCE_MEDIA_BASE_URL?:string;
 readonly VITE_WOOCOMMERCE_MEDIA_PRODUCTION_BASE_URL?:string;
 readonly VITE_WORDPRESS_HERO_ENDPOINT?:string;
 readonly VITE_WORDPRESS_PROMO_BANNER_ENDPOINT?:string;
 readonly VITE_PRODUCT_VIEWERS_ENDPOINT?:string;
 readonly VITE_WOOCOMMERCE_REVIEWS_ENDPOINT?:string;
}
interface ImportMeta { readonly env:ImportMetaEnv }

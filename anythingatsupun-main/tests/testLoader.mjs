import {createRequire} from 'node:module';
import vm from 'node:vm';
import path from 'node:path';
import {rolldown} from 'rolldown';
export async function loadTestModules(origin='https://staging.test',includeApp=false,options={}){
 const env={PROD:true,DEV:false,VITE_WOOCOMMERCE_SHIPPING_PREPARATION_ENABLED:String(options.shippingPreparationEnabled??false),VITE_WOOCOMMERCE_STORE_API_PRODUCTION_BASE_URL:origin+'/wp-json/wc/store/v1',VITE_WOOCOMMERCE_MEDIA_PRODUCTION_BASE_URL:origin,VITE_WOOCOMMERCE_CART_ENABLED:String(options.cartEnabled??false),VITE_WOOCOMMERCE_CART_API_BASE_URL:origin+'/wp-json/wc/store/v1'};
 const imports=['export * as api from '+JSON.stringify(path.resolve('src/services/productService.ts'))+';', 'export {catalogQueryClient as client} from '+JSON.stringify(path.resolve('src/services/queryClient.ts'))+';', 'export {sanitizeProductHtml} from '+JSON.stringify(path.resolve('src/components/ProductRichText.tsx'))+';'];
 imports.push('export {OptimizedImage,responsiveImageSource} from '+JSON.stringify(path.resolve('src/components/OptimizedImage.tsx'))+';');
 imports.push('export * as classicCheckout from '+JSON.stringify(path.resolve('src/services/classicCheckoutPreparation.ts'))+';');
 imports.push('export * as checkoutPreparation from '+JSON.stringify(path.resolve('src/services/checkoutPreparation.ts'))+';');
 imports.push('export {checkoutRepository} from '+JSON.stringify(path.resolve('src/services/cartCheckoutService.ts'))+';');
 imports.push('export * as cartApi from '+JSON.stringify(path.resolve('src/services/storeCartService.ts'))+';');
 imports.push('export * as guestCart from '+JSON.stringify(path.resolve('src/services/guestCartSync.ts'))+';');
 imports.push('export {StoreProvider,useStore} from '+JSON.stringify(path.resolve('src/context/StoreContext.tsx'))+';');
 if(includeApp)imports.push('export {default as App} from '+JSON.stringify(path.resolve('src/App.tsx'))+';');
 const bundle=await rolldown({input:'virtual:test',external:id=>!id.startsWith('.')&&!path.isAbsolute(id)&&id!=='virtual:test',plugins:[{name:'test-environment',resolveId:id=>id==='virtual:test'?id:null,load:id=>id==='virtual:test'?imports.join('\n'):null,transform(code,id){if(id.includes('/src/')||id.includes('\\src\\'))return code.replace(/import\.meta\.env\.([A-Z_]+)/g,(_,key)=>JSON.stringify(env[key])??'undefined')}}]});
 try{const {output}=await bundle.generate({format:'cjs',codeSplitting:false});const module={exports:{}};vm.runInThisContext('(function(require,module,exports){'+output[0].code+'\n})')(createRequire(import.meta.url),module,module.exports);return module.exports}finally{await bundle.close()}
}

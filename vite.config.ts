import {validateProductionBuild} from './config/productionBuild.mjs';
import {defineConfig,loadEnv} from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig(({mode})=>{
 const env=loadEnv(mode,'.','');
 if(mode==='release')validateProductionBuild(env);
 return {plugins:[react()],server:{proxy:env.WOOCOMMERCE_PROXY_TARGET?{
 '/store-api':{target:env.WOOCOMMERCE_PROXY_TARGET,changeOrigin:true,rewrite:path=>path.replace(/^\/store-api/,'/wp-json/wc/store/v1')}
 }:{}}};
});

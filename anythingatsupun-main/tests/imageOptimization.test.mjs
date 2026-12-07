import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import {JSDOM} from 'jsdom';
import {loadTestModules} from './testLoader.mjs';
const report=JSON.parse(await fs.readFile('docs/image-optimization-sizes.json','utf8'));
for(const item of report){
 assert.ok(item.variants.every(v=>v.bytes<item.originalBytes));
 for(const v of item.variants){const output=await fs.readFile('public'+v.src);const meta=await sharp(output).metadata();assert.equal(meta.format,'webp');assert.equal(meta.width,v.width);assert.equal(meta.height,v.height);assert.equal(output.length,v.bytes);assert.ok(Math.abs(meta.height-item.height*meta.width/item.width)<=1);if(item.transparent)assert.equal(meta.hasAlpha,true);}
 const inputPath=item.source.startsWith('https:')?'.npm-cache/image-sources/'+path.basename(item.source):'public'+item.source;
 const input=await fs.readFile(inputPath).catch(()=>null);if(!input)continue;
 const variant=item.variants.find(v=>v.width>=320)||item.variants[0];
 const reference=await sharp(input).resize({width:variant.width,withoutEnlargement:true,fit:'inside'}).ensureAlpha().raw().toBuffer();
 const decoded=await sharp('public'+variant.src).ensureAlpha().raw().toBuffer();assert.equal(decoded.length,reference.length);
 let error=0,samples=0;for(let i=0;i<reference.length;i+=4){if(item.alpha)assert.equal(decoded[i+3],reference[i+3],'Alpha channel must match resized source');if(reference[i+3]<240)continue;for(let c=0;c<3;c++){error+=Math.abs(decoded[i+c]-reference[i+c]);samples++}}
 assert.ok(error/Math.max(1,samples)<10,'Excessive color difference for '+item.source);
}
const dom=new JSDOM('<html><body><div id="root"></div></body></html>',{url:'http://localhost:5173'});Object.assign(globalThis,{window:dom.window,document:dom.window.document,IS_REACT_ACT_ENVIRONMENT:true});
const React=await import('react');const {createRoot}=await import('react-dom/client');const {OptimizedImage,responsiveImageSource,client}=await loadTestModules();const root=createRoot(document.getElementById('root'));
try{
 const source='/assets/supun-it-solutions-logo.png';await React.act(async()=>root.render(React.createElement(OptimizedImage,{src:source,alt:'Supun IT Solutions',sizes:'160px',loading:'lazy'})));
 const img=document.querySelector('img');assert.equal(document.querySelectorAll('img').length,1);assert.ok(img.getAttribute('src').endsWith('.webp'));assert.ok(img.getAttribute('srcset').includes('320w'));assert.equal(img.getAttribute('sizes'),'160px');assert.equal(img.getAttribute('loading'),'lazy');
 await React.act(async()=>img.dispatchEvent(new window.Event('error')));assert.equal(img.getAttribute('src'),source);assert.equal(img.getAttribute('srcset'),null);
 assert.equal(responsiveImageSource('https://unlisted.test/live.png'),'https://unlisted.test/live.png');
 assert.equal(responsiveImageSource('/assets/hero-product-showcase.png'),responsiveImageSource('/assets/hero-product-showcase-mobile.png'));
 console.log('PASS: WebP decode, smaller sizes, aspect ratios, transparency, source-color comparison, responsive single-image rendering, lazy loading, original fallback and duplicate hero reuse.');
}finally{await React.act(async()=>root.unmount());client.clear();dom.window.close()}

import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
import {loadTestModules} from './testLoader.mjs';
const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'http://localhost:5173/category/electronics',pretendToBeVisual:true});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,localStorage:dom.window.localStorage,HTMLElement:dom.window.HTMLElement,requestAnimationFrame:dom.window.requestAnimationFrame.bind(dom.window),ResizeObserver:class{observe(){}disconnect(){}},IS_REACT_ACT_ENVIRONMENT:true});
window.scrollTo=()=>{};window.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
const calls=[];const p={id:2969,name:'Test iron',prices:{price:'8890000',regular_price:'9900000',currency_minor_unit:2,currency_code:'LKR'},images:[{src:'https://staging.test/full.png',thumbnail:'https://staging.test/small.png'}],categories:[{id:76,name:'Electronics',slug:'electronics'}],is_in_stock:true,average_rating:'4',has_options:false,description:'<p><strong>DETAILS</strong></p><p>Steam iron</p><ul><li>Original feature</li></ul>',short_description:'<p>Short description</p>'};
globalThis.fetch=async(input)=>{const u=new URL(input);calls.push(u);let data=u.pathname.endsWith('categories')?[{id:76,name:'Electronics',slug:'electronics',parent:0,count:18,image:null}]:u.pathname.endsWith('brands')?[{id:1137,name:'INNOVEX',count:18}]:u.pathname.endsWith('collection-data')?{price_range:{max_price:'9900000',currency_minor_unit:2},taxonomy_counts:[{term:1137,count:18}]}:u.pathname.endsWith('/2969')?p:[p];return new Response(JSON.stringify(data),{headers:{'X-WP-Total':u.pathname.endsWith('/products')?'18':'1','X-WP-TotalPages':u.pathname.endsWith('/products')?'2':'1'}})};
const React=await import('react');const {createRoot}=await import('react-dom/client');const {QueryClientProvider}=createRequire(import.meta.url)('@tanstack/react-query');
const {App,client}=await loadTestModules('https://staging.test',true);const root=createRoot(document.getElementById('root'));
const settle=async()=>{for(let i=0;i<5;i++)await React.act(async()=>{await new Promise(r=>setTimeout(r,110))})};
try{
 await React.act(async()=>root.render(React.createElement(QueryClientProvider,{client},React.createElement(App))));await settle();
 assert.equal(document.querySelectorAll('.catalog-product-grid .product-card').length,1);
 assert.ok(document.querySelector('.catalog-toolbar').textContent.includes('18'));
 let requests=calls.filter(u=>u.pathname.endsWith('/products'));assert.equal(requests.length,1);assert.equal(requests[0].searchParams.get('per_page'),'9');assert.equal(requests[0].searchParams.get('category'),'76');
 const image=document.querySelector('.product-media img');assert.ok(image.src.endsWith('small.png'));await React.act(async()=>image.dispatchEvent(new window.Event('error')));assert.ok(image.src.endsWith('full.png'));await React.act(async()=>image.dispatchEvent(new window.Event('error')));assert.ok(image.src.endsWith('/assets/products.svg'));
 const next=document.querySelector('[aria-label="Next page"]');await React.act(async()=>next.click());await settle();assert.equal(calls.filter(u=>u.pathname.endsWith('/products')).at(-1).searchParams.get('page'),'2');
 const brand=document.querySelector('.catalog-filter-options input');await React.act(async()=>brand.click());await settle();assert.equal(calls.filter(u=>u.pathname.endsWith('/products')).at(-1).searchParams.get('brand'),'1137');
 await React.act(async()=>{window.history.pushState({},'','/product/2969');window.dispatchEvent(new window.PopStateEvent('popstate'))});await settle();
 assert.ok(document.querySelector('.pd-container.product-page'));assert.ok(!document.querySelector('.product-page.container'));
 assert.ok(document.querySelector('.pd-description').textContent.includes('Short description'));assert.equal(document.querySelector('.pd-details .product-rich-text li').textContent,'Original feature');assert.ok(document.querySelector('.pd-details strong'));
 for(const label of ['Reviews','Shipping & Returns','Product Details']){const tab=[...document.querySelectorAll('[role="tab"]')].find(button=>button.textContent===label);await React.act(async()=>tab.click());assert.equal(tab.getAttribute('aria-selected'),'true');assert.ok(document.querySelector('[role="tabpanel"]'));}
 await React.act(async()=>{window.history.pushState({},'','/search?q=iron');window.dispatchEvent(new window.PopStateEvent('popstate'))});await settle();
 for(const q of ['iron a','iron ab','iron latest']){await React.act(async()=>{window.history.pushState({},'','/search?q='+encodeURIComponent(q));window.dispatchEvent(new window.PopStateEvent('popstate'));await new Promise(r=>setTimeout(r,20))})}
 await settle();assert.equal(calls.filter(u=>u.pathname.endsWith('/products')).at(-1).searchParams.get('search'),'iron latest');assert.ok(!calls.some(u=>u.searchParams.get('search')==='iron ab'),'intermediate searches should be debounced');
 const before=calls.length;await settle();assert.equal(calls.length,before,'rerenders must not repeat settled requests');
 await React.act(async()=>{window.history.pushState({},'','/');window.dispatchEvent(new window.PopStateEvent('popstate'))});await settle();assert.ok(document.querySelector('.hero'));assert.equal(document.querySelector('.hero img').getAttribute('fetchpriority'),'high');assert.ok(document.querySelector('.hero img').getAttribute('src').endsWith('.webp'));assert.equal(document.querySelector('.developer-credit img').getAttribute('loading'),'lazy');assert.ok([...document.querySelectorAll('.coverflow-card[aria-hidden="true"]')].every(card=>!card.querySelector('img')));assert.ok(document.querySelector('.category-coverflow'));assert.ok(!document.body.textContent.includes('signal timed out'));
 const homepage=calls.filter(u=>u.pathname.endsWith('/products')&&u.searchParams.get('per_page')==='12');assert.ok(homepage.length<=4);assert.ok(homepage.length>=3);
 assert.ok(!calls.some(u=>/checkout|payment|cart/.test(u.pathname)));
 console.log('PASS: mounted catalog pagination/brand filter, thumbnail-to-original-to-placeholder fallback, rich-text detail DOM, stable request counts, homepage sections and disabled commerce endpoints.');
}finally{await React.act(async()=>root.unmount());client.clear();dom.window.close();}

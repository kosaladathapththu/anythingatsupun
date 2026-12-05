import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {loadTestModules} from './testLoader.mjs';
const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'http://localhost:5173'});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,localStorage:dom.window.localStorage});
const {api,client,sanitizeProductHtml}=await loadTestModules();
const calls=[];let fail=false;let delay=false;
const fixture={id:2969,name:'Test',prices:{price:'8890000',regular_price:'9900000',currency_minor_unit:2,currency_code:'LKR'},images:[{src:'https://staging.test/full.png',thumbnail:'https://staging.test/small.png',srcset:'https://staging.test/small.png 300w'}],categories:[{id:76,name:'Electronics',slug:'electronics'}],is_in_stock:true,average_rating:'4',has_options:false,description:'<p><strong>Details</strong></p><ul><li>Original words</li></ul>',short_description:'<p>Short text</p>',permalink:'https://staging.test/product/test'};
globalThis.fetch=async(input,options={})=>{
 const url=new URL(input);calls.push(url);
 if(delay)return new Promise((_,reject)=>options.signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')),{once:true}));
 if(fail)return new Response('{}',{status:503});
 let body;
 if(url.pathname.endsWith('categories'))body=[{id:76,name:'Electronics',slug:'electronics',parent:0,count:20,image:null},{id:83,name:'Watches',slug:'wrist-watches',parent:0,count:12,image:null}];
 else if(url.pathname.endsWith('brands'))body=[{id:1137,name:'INNOVEX',count:13}];
 else if(url.pathname.endsWith('collection-data'))body={price_range:{max_price:'9900000',currency_minor_unit:2},taxonomy_counts:[{term:1137,count:13}]};
 else if(url.pathname.endsWith('/2969'))body=fixture;
 else body=[fixture];
 return new Response(JSON.stringify(body),{headers:{'X-WP-Total':url.pathname.endsWith('/products')?'20':'2','X-WP-TotalPages':url.pathname.endsWith('/products')?'3':'1'}});
};
try{
 const mapped=api.mapWooProduct(fixture);assert.equal(mapped.price,88900);assert.equal(mapped.originalPrice,99000);assert.equal(mapped.stock,true);assert.equal(mapped.thumbnail,fixture.images[0].thumbnail);assert.ok(mapped.imageSrcSet.includes('300w'));assert.equal(mapped.descriptionHtml,fixture.description);assert.equal(mapped.shortDescriptionHtml,fixture.short_description);assert.ok(!mapped.description.includes('<'));
 for(const prices of [{...fixture.prices,currency_minor_unit:-1},{...fixture.prices,price:'invalid'},{...fixture.prices,currency_code:'USD'}])assert.throws(()=>api.mapWooProduct({...fixture,prices}));
 assert.equal(api.mapWooProduct({...fixture,images:[]}).image,'/assets/products.svg');
 const options={categorySlug:'watches',page:2,perPage:9,brandIds:[1137],maxPrice:50000,inStock:true,onSale:true,search:'Test & value',orderBy:'price',order:'desc'};
 const [a,b]=await Promise.all([client.fetchQuery(api.productPageOptions(options)),client.fetchQuery(api.productPageOptions(options))]);
 assert.equal(a.total,20);assert.equal(b.totalPages,3);const products=calls.filter(url=>url.pathname.endsWith('/products'));assert.equal(products.length,1);
 const params=products[0].searchParams;for(const [key,value] of Object.entries({category:'83',page:'2',per_page:'9',brand:'1137',max_price:'5000000','stock_status[]':'instock',on_sale:'true',search:'Test & value',orderby:'price',order:'desc'}))assert.equal(params.get(key),value);
 await client.fetchQuery(api.productPageOptions(options));assert.equal(calls.filter(u=>u.pathname.endsWith('/products')).length,1);
 await api.getCategoryTerms();assert.equal(calls.filter(u=>u.pathname.endsWith('categories')).length,1);
 const facets=await api.fetchCatalogFacets({categorySlug:'electronics'});assert.equal(facets.maxPrice,99000);assert.equal(facets.brands[0].count,13);
 const missing=await api.fetchProductPage({categorySlug:'missing'});assert.equal(missing.items.length,0);
 await api.getProductById(2969);await api.getProductById(2969);assert.equal(calls.filter(u=>u.pathname.endsWith('/2969')).length,1);
 fail=true;const start=calls.length;await assert.rejects(client.fetchQuery(api.productPageOptions({search:'failure'})),/503/);assert.equal(calls.length-start,2);fail=false;
 delay=true;const canceled=client.fetchQuery(api.productPageOptions({search:'outdated'}));await new Promise(resolve=>setTimeout(resolve,10));await client.cancelQueries({queryKey:['product-page',{search:'outdated'}]});await assert.rejects(canceled);delay=false;

 const dirty='<h2>Heading</h2><p><strong>Bold</strong><br>Line</p><ul><li>Bullet</li></ul><ol><li>Number</li></ol><table><tr><td>Cell</td></tr></table><span style="font-size: 24px; position:fixed; background:url(https://tracker.test/x)">Size</span><script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)" onclick="alert(1)">Link</a>';
 const safe=sanitizeProductHtml(dirty+'<p><style>body{display:none}</style><span style="font-size:1.25em">Sized</span></p>');assert.ok(!safe.includes('display:none'));assert.ok(safe.includes('font-size: 1.25em'));assert.ok(!/script|onerror|onclick|javascript:|position:|tracker.test/i.test(safe));for(const tag of ['h2','p','strong','br','ul','ol','li','table','td'])assert.ok(safe.includes('<'+tag));assert.ok(safe.includes('font-size: 24px'));assert.ok(sanitizeProductHtml(fixture.description).includes('Original words'));
 console.log('PASS: bounded server pagination, full-scope filters/counts, category aliases/cache, GET deduplication, retry limit, cancellation, LKR/stock, thumbnail fallback metadata and sanitized HTML formatting.');
}finally{client.clear();dom.window.close();}

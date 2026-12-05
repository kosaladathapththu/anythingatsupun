# Staging performance, images and description repair

## Findings and changes

The previous StoreProvider invoked getPublishedProducts on mount; that called storeCollection, which downloaded six sequential 100-product pages before rendering anything. Categories were fetched separately and fetched again by category filters. The 15-second per-request AbortSignal timeout in storeRequest propagated its raw TimeoutError text to the homepage. There was no query cache, retries or real server-side product pagination; catalog filters, sorting and pagination operated on the full downloaded catalog. React StrictMode could start duplicate development requests, and obsolete provider requests were not canceled. The intermittent timeout was not reproduced during the timing run, so the exact remote page that exceeded 15 seconds in a user's failing session remains unknown. The overfetch and raw timeout propagation are confirmed in the prior code.

TanStack Query now shares catalog GETs, caches product queries for five minutes and taxonomy terms for fifteen minutes, avoids focus-triggered refetches, cancels abandoned product/page requests via query signals, and retries failed GETs once after 500ms. Requests have a 20-second timeout with a useful error message. No cart mutation is retried by these changes. The initial provider product list is bounded to 12 and enabled only on home/cart pages. Persisted cart/wishlist IDs are hydrated separately with bounded include queries, so products outside the first page remain available. Recently viewed items also fetch their saved IDs instead of disappearing when not in the first 12. Related products use a separate category-limited page.

Catalog pages request nine products with page/per_page, category term IDs, search, price, brand, sale, stock, rating and order parameters. Total counts and page counts come from API headers. Product collection-data supplies full-scope price/brand facets, and the brand taxonomy is cached; filters are not restricted to the displayed nine products. Search and filter changes are debounced 250ms. Four home sections each request twelve relevant products, rather than filtering the same global all-product download. Header navigation, category carousel, hero, promotions, colors, routes and product card dimensions were retained. Loading skeletons fill the existing product regions.

The nine sampled newest Electronics products' original and thumbnail image requests all returned HTTP 200. No broken URL was found in that sample; some originals took 4.7-7.4 seconds in a concurrent download batch. Cards now use WooCommerce thumbnail/srcset metadata with stable dimensions, asynchronous decoding and offscreen lazy loading. The first three catalog images are prioritized. Errors clear srcset, try the original image, then show the existing neutral product placeholder. Existing mobile content-visibility:auto on product images was overridden to visible, avoiding skipped image rendering alongside native lazy loading. No product photos were fabricated. Gallery images also handle failures. More images exist beyond the sample; a failed remote file will correctly show the placeholder.

The mapper previously used textContent to discard all description tags. It now keeps separate original descriptionHtml and shortDescriptionHtml fields, while preserving the plain-text description for existing text-only consumers. Only ProductRichText renders rich HTML, through DOMPurify. Scripts, forms, event handlers, unsafe links, global style tags and unapproved inline CSS are removed. Paragraphs, headings, ordered/unordered lists, bold, breaks and tables are preserved, with scoped readable spacing/typography and horizontal table overflow on mobile. A small safe font-size/weight/alignment allowlist preserves useful inline text formatting. The sanitizer is loaded in a separate product-description chunk so homepage visitors do not download it immediately.

Product 2969 returns twelve paragraphs and two strong elements, with no actual list tags; the React renderer preserves those paragraphs rather than inventing bullet points. The matching public WordPress pages on staging and the existing live domain both returned 200 and contained the original wording including Uniform heat Distribution. They were read only. Generic list/table fixtures verify those structures for products that actually contain them.

## Actual measurements

See catalog-measurements.json for raw data. These are single-run developer-machine network timings, not browser LCP, not guaranteed production timings, and not a controlled cold-cache experiment. The old full-catalog pattern and the new smaller query intentionally transfer different amounts of data. Home measurement follows Electronics, so taxonomy data is already cached.

| Operation | Time | Requests | Payload/product count |
|---|---:|---:|---|
| Old initial all-product download | 9,085ms | 6 | 4,030,189 bytes; 591 products |
| New first Electronics page, including taxonomy fetch | 1,212ms | 2 | 215,504 bytes; 9 products; total 240 |
| Same Electronics query from fresh cache | 1ms | 0 | no transfer |
| Four homepage sections, taxonomy cached | 1,383ms | 4 | 427,356 bytes; 12 products per section |
| Product 9642 original image | 2,334ms | 1 | 346,841 bytes |
| Its WooCommerce 600px thumbnail | 2,128ms | 1 | 120,217 bytes |

The thumbnail reduces transferred bytes by about 65%, but image-server latency remains material. The image timing pair was sequential and may be affected by connection/CDN warming. No backend/image server changes were made.

## Tests and limitations

Passed:

- node tests/productService.test.mjs: bounded server pagination, counts, category aliases, price/brand/stock/sale/search parameters, cache reuse, in-flight deduplication, category reuse, limited retries, cancellation, LKR prices/stock, image metadata, missing-image fallback, malicious HTML removal and retained list/table/paragraph/font formatting.
- node tests/catalogRender.test.mjs: mounted React catalog pagination and brand filtering, debounced search, image fallback events, rich description DOM, stable request counts across rerenders, homepage sections, and no cart/checkout/payment endpoint requests.
- node tests/storeCartService.test.mjs: existing cart gates/token behavior and development-proxy regression coverage.
- npm.cmd run build: TypeScript/Vite production build succeeds, including the lazy sanitizer chunk and Apache .htaccess.

No real-browser/mobile screenshot or Web Vitals verification was completed. Browser access host was unavailable; a Windows Chrome attempt was stopped by Computer Use because it could not confidently identify the current browser URL. No further browser automation was performed. DOM tests do not prove visual appearance or image decoding in a real browser. Refresh/Apache routing must be verified on hosting after upload; the unchanged public/.htaccess fallback is copied to dist.

Production and development env settings still have VITE_WOOCOMMERCE_CART_ENABLED=false. Checkout submission, login and payment code were not changed. No orders, sessions, notifications or test payments were created. Only public catalog GETs were issued against WordPress.

Staging API checks currently allow the exact React staging origin and expose pagination headers for products, brands and collection-data. No CORS blocker was observed for those routes. If the hosting operator changes the allowlist, keep these public catalog routes allowed for only https://react-stage.supuncompanies.com, including categories/details and error responses, and expose X-WP-Total/X-WP-TotalPages. No wildcard or credential permission is needed. No backend changes were made by this task.

## Files changed

- package.json, package-lock.json: TanStack Query/DOMPurify runtime dependencies and jsdom for tests.
- src/main.tsx: shared query provider.
- src/services/queryClient.ts: shared cache/retry policy.
- src/services/productService.ts: bounded server pages, query keys, filters/facets, taxonomy/detail caching, image metadata, rich description fields and timeouts.
- src/services/categoryService.ts: reuse cached category terms.
- src/services/useDebouncedValue.ts: request debounce.
- src/context/StoreContext.tsx: bounded base catalog and targeted persisted-ID hydration; existing cart actions retained.
- src/types/commerce.ts: image/rich-text metadata.
- src/pages/Home.tsx: four independent bounded product sections.
- src/pages/Catalog.tsx: server pagination/filtering, facets, counts, debounce and skeletons.
- src/pages/Product.tsx: cached detail/related queries, short/full rich-text display and gallery error handling.
- src/components/ProductCard.tsx, src/components/ProductImage.tsx: responsive images, prioritization and fallback.
- src/components/ProductRichText.tsx: sanitized description rendering.
- src/components/ProductSkeletons.tsx: loading placeholders.
- src/components/home/RecentlyViewed.tsx: targeted persisted-ID lookup.
- src/styles.css: scoped rich-text typography, skeletons and product-image visibility; no card dimensions or general design changed.
- tests/productService.test.mjs, tests/catalogRender.test.mjs, tests/testLoader.mjs: service/sanitizer/render regression tests and test bundling helper.
- tests/measureCatalog.mjs: reproducible read-only benchmark (requires network access; downloads the old full catalog once for comparison).
- docs/catalog-measurements.json: actual measurements.
- docs/STAGING-DEPLOYMENT.md: updated CORS state and repair reference.
- docs/STAGING-PERFORMANCE-REPORT.md: this report.

## Redeploy only React staging

1. Build from anythingatsupun-main with npm.cmd run build. Do not change .env.production to the live backend or enable cart.
2. In cPanel Domains, confirm the separate document root for react-stage.supuncompanies.com. Back up the current React staging static files. Do not use either WordPress document root.
3. In File Manager enable Show Hidden Files. Upload all CONTENTS of dist: index.html, .htaccess, and the entire assets directory with every file/subdirectory. Include the new ProductRichText JavaScript chunk. Upload assets first and index.html last; keep previous hashed assets temporarily for already-open tabs.
4. Do not upload source/env files, node_modules or credentials. No Node server or WordPress file upload is required. Do not deploy this to anythingatsupun.lk or ats-stage.supuncompanies.com.
5. Clear only the React staging cache if your host/CDN uses one, then hard-refresh https://react-stage.supuncompanies.com.
6. Confirm homepage sections load; Electronics pagination, images, price/brand/stock/sale filters and search work; product/2969 shows separate paragraphs and bold text; another product with real lists displays list markers; and mobile at 390px has no table overflow outside the description.
7. Refresh direct /shop, /category/electronics and /product/2969 routes. Confirm GETs use the staging backend with pagination headers, no repeated all-product requests occur, and no cart mutation, checkout or payment request is sent.
8. To roll back, restore only the prior React staging static build. This task did not deploy anything automatically.

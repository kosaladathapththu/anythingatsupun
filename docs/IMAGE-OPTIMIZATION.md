# Frontend image optimization

## Identified images

- supun-it-solutions-logo.png is a local footer developer-credit image, previously requested at 1,736,690 bytes despite rendering at 120-160 CSS pixels wide.
- category-tv-transparent.png is local Electronics artwork used by the homepage category carousel and category hero/navigation.
- BLENDERS.png is public WooCommerce category artwork for BLENDERS (term 259), at /wp-content/uploads/2025/05/BLENDERS.png.
- Add-a-heading-18.png is public WooCommerce AIRFRYERS category artwork (term 480), at /wp-content/uploads/2025/11/Add-a-heading-18.png.

The remote files were copied read-only and optimized into this frontend's public/assets/optimized directory. WordPress files, categories, product information, prices and endpoints were not edited. Only these exact artwork source URLs are substituted at rendering time; other API images stay live. If an operator overwrites one of those two WordPress files at the same URL, regenerate with --refresh to update the frontend copy. A changed source URL automatically bypasses the allowlist.

## Encoding and responsive loading

Generated 17 source-path mappings for 16 distinct images. The duplicate desktop/mobile hero showcase PNGs share one set of generated URLs. The nine local category artworks, active hero artwork and KOKO promotional banner were also optimized, since they are loaded on the same pages and several are over 1MB.

WebP uses quality 92, alpha quality 100 and no cropping. The footer logo uses lossless WebP after resizing. Proportions are preserved and no image is enlarged beyond its source width. True transparent alpha channels are preserved. The Blender PNG has an alpha channel but is fully opaque; WebP safely omits that unused channel.

Category variants: 128, 320, 640 and 960px. Footer variants: 160, 320 and 480px. Hero/banner variants: 480, 768, 1200 and up to 1920px, bounded by original dimensions. Browser srcset/sizes selection supplies the appropriate source for viewport and device pixel ratio. Existing CSS dimensions, content and artwork framing are unchanged.

Footer logo and all below-fold category carousel images are lazy loaded. Cards outside the five visible category-carousel positions do not mount image elements until needed. The current hero remains eager and first-slide fetchPriority=high. Existing below-fold promo lazy loading is retained. Each image renders one img element, picture sources select one responsive resource, and identical artwork shares URLs instead of separate desktop/mobile copies. Missing optimized assets fall back to their original source without retaining a broken srcset.

## Actual file sizes

Bytes below are encoded file sizes, not estimated network timing. The displayed variant depends on viewport/DPR; higher-resolution alternatives are included. Full dimensions, source bytes and every generated filename/size are in image-optimization-sizes.json.

| Image | Original bytes | Example optimized bytes | Reduction |
|---|---:|---:|---:|
| category-tv-transparent.png | 1,391,328 | 48,752 (640px) | 96.5% |
| supun-it-solutions-logo.png | 1,736,690 | 33,902 (320px) | 98.0% |
| BLENDERS.png | 1,713,890 | 7,496 (128px) | 99.6% |
| Add-a-heading-18.png | 1,459,963 | 7,144 (128px) | 99.5% |

Original files remain available as fallbacks, so dist still includes them; they are no longer the normal request path for these renderers. Do not infer page transfer size by summing all files in dist or all srcset variants. A browser selects one variant per rendering need.

## Verification

Passed tests/imageOptimization.test.mjs: all generated files decode as WebP, every variant is smaller than its source, dimensions/proportions match, meaningful transparency remains, resized-source alpha values match exactly, sampled RGB mean absolute error is below 10/255, one responsive img is rendered, lazy loading and original-source fallback work, and duplicate hero sources reuse URLs. An original/WebP contact sheet for the four named images was visually inspected; no composition or branding changes were observed.

Passed catalog rendering, product service/sanitizer and cart regression tests. npm.cmd run build succeeds. Build currently reports a non-fatal main-chunk warning just above 500KB (about 146KB gzip). Route-level code splitting is a separate remaining JavaScript opportunity, not part of these image changes.

No end-to-end browser load-time measurement was taken. The user's 9.51s / 16.5MB / 68 requests includes extension traffic, which frontend code cannot control. Compare a clean-profile or extensions-disabled browser run after upload with identical viewport, cache state and network conditions. Upstream WooCommerce images outside this artwork allowlist still use the existing responsive image implementation and can be limited by backend/image-server latency. No overall page-load time improvement is claimed from file-size measurements alone.

Checkout, order creation and payment logic were not touched. Cart API enablement remains false in production/development configuration. No WordPress/production changes or deployment were performed.

## Changed files

- package.json and package-lock.json: Sharp as a development-only encoder, plus optimize:images command.
- scripts/optimize-images.mjs: reproducible encoding, content-hashed filenames and identical-source deduplication.
- public/assets/optimized/*.webp: 16 images with responsive variants; exact files listed in image-optimization-sizes.json.
- src/config/optimizedImages.ts: generated source-to-variant mapping; no category/product data mutation.
- src/components/OptimizedImage.tsx: shared responsive renderer and original-source fallback.
- src/components/Layout.tsx: lazy responsive footer credit logo.
- src/pages/Home.tsx: responsive/lazy category artwork and defer hidden images.
- src/pages/Catalog.tsx: responsive category hero artwork.
- src/components/catalog/CategoryNavigation.tsx: small responsive category thumbnails.
- src/components/home/HeroSection.tsx: optimized desktop/mobile picture sources; preserves hero priority.
- src/components/home/PromotionalBannerSection.tsx: optimized responsive promotional artwork; retains lazy loading.
- tests/imageOptimization.test.mjs: encoding, fidelity and image rendering checks.
- tests/catalogRender.test.mjs: priority/lazy/hidden-image regression checks.
- tests/testLoader.mjs: exposes the renderer to tests.
- docs/image-optimization-sizes.json and docs/IMAGE-OPTIMIZATION.md: exact sizes and this report.

## Regenerate and test

From anythingatsupun-main:

    npm.cmd run optimize:images
    # To refresh the two public source files from staging:
    npm.cmd run optimize:images -- --refresh
    node tests/imageOptimization.test.mjs
    node tests/catalogRender.test.mjs
    node tests/productService.test.mjs
    node tests/storeCartService.test.mjs
    npm.cmd run build

Remote originals are cached under ignored .npm-cache/image-sources. Encoding is deliberately offline after the cache is populated unless --refresh is given. Normal builds use committed generated assets and never require downloading images from WordPress.

## cPanel upload after review

Back up only the react-stage.supuncompanies.com static document root. Upload the entire dist/assets directory first, including assets/optimized and all JavaScript chunks; then upload dist/.htaccess and dist/index.html last. Enable Show Hidden Files to include .htaccess. Upload contents of dist directly into the React staging root, not into an extra dist subfolder. Keep prior hashed assets temporarily for already-open tabs. Do not upload source env files or node_modules, and do not replace either WordPress root.

After upload, hard-refresh and verify the homepage hero, category carousel, Electronics subcategories, footer logo and mobile appearance. In Network, confirm the four named image usages load WebP variants, the hero has high priority, the footer logo waits until near view, and extension requests are excluded from site measurements. Refresh a direct React route to verify the retained Apache SPA rewrite. Nothing was deployed automatically.

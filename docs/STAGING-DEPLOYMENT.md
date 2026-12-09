# React staging handover

## Scope and architecture

Only this React project was changed. No deployment, DNS, WordPress settings, orders or payments were changed.

- API configuration: src/config/api.ts; development proxy: vite.config.ts.
- Public product listing, detail and search: src/services/productService.ts; pages/Home.tsx, Catalog.tsx, Product.tsx; components/ProductCard.tsx.
- Public categories: src/services/categoryService.ts; original navigation presentation: src/data/catalog.ts and components/Layout.tsx.
- Cart state: context/StoreContext.tsx; services/cartCheckoutService.ts (local storage), storeCartService.ts (optional API).
- Checkout: pages/CheckoutPage.tsx; submission remains a notice only, and createCheckout throws an unconfigured error.
- Account: services/accountService.ts, components/account/AccountDashboard.tsx; existing injected-session flow unchanged.
- Hero and promotions retain their independent configuration/services and original presentation.

## Environment

.env.production:

```env
VITE_WORDPRESS_API_BASE_URL=https://ats-stage.supuncompanies.com/wp-json
VITE_WOOCOMMERCE_STORE_API_PRODUCTION_BASE_URL=https://ats-stage.supuncompanies.com/wp-json/wc/store/v1
VITE_WOOCOMMERCE_MEDIA_PRODUCTION_BASE_URL=https://ats-stage.supuncompanies.com
VITE_WOOCOMMERCE_CART_ENABLED=false
```

.env.local keeps VITE_WOOCOMMERCE_STORE_API_BASE_URL=/store-api, WOOCOMMERCE_PROXY_TARGET=https://ats-stage.supuncompanies.com, VITE_WOOCOMMERCE_MEDIA_BASE_URL=https://ats-stage.supuncompanies.com and VITE_WOOCOMMERCE_CART_ENABLED=false. The existing .env.development.local override now also sets cart enabled=false. Do not add an .env.production.local override enabling carts. Vite embeds public environment values at build time; never upload secrets or rely on changing an env file after building.

Original menu URLs camy and watches resolve to WooCommerce camy_products and wrist-watches. Category requests resolve the backend term ID before filtering products. Original menu labels, order and artwork remain; matched categories expose real backend children/counts. Product prices use currency_minor_unit; LKR is validated to avoid displaying another currency as rupees. Permalinks and returned variation metadata are retained, but variation selection/purchasing is not newly implemented. No demo products are used in live fetching or error states.

## Verification and remaining blocker

On 2026-12-02, public HTTPS product/category requests returned 200; the backend reported 591 products. Detail and search requests also returned 200. Example API price 8890000 with minor unit 2 equals Rs. 88,900.00. API and cart regression tests pass. Dependency installation initially failed with Windows EPERM because the project Vite process held the Rolldown native module open; stopping that process allowed npm ci to pass without dependency upgrades.

Update from the performance repair: staging GET checks now return Access-Control-Allow-Origin: https://react-stage.supuncompanies.com and expose X-WP-Total/X-WP-TotalPages for products, brands and collection-data. The earlier CORS blocker was resolved on the backend outside this task. Local Vite proxy requests avoid that browser CORS requirement. The later repair includes mounted React DOM tests for catalog pagination, filters, search, image fallback, homepage and descriptions. Real-browser visual/mobile checks still need manual verification: the browser connector was unavailable and Windows Computer Use ended because it could not reliably identify the current browser URL. No CSS or page layout was changed in this task.

## Required staging backend CORS change (backend operator)

Apply only to ats-stage.supuncompanies.com public /wp-json/wc/store/v1/products, /products/categories, /products/brands and /products/collection-data routes, including product detail URLs, query variants, and error responses:

1. Allow the exact request Origin https://react-stage.supuncompanies.com. Return Access-Control-Allow-Origin: https://react-stage.supuncompanies.com on actual GET responses as well as OPTIONS. Add Vary: Origin without removing existing Vary values. Do not send duplicate allow-origin headers.
2. Allow GET, HEAD, OPTIONS. If a preflight occurs, allow the requested Accept and Content-Type headers. No credentialed requests are needed for public catalog reads.
3. Preserve/expose X-WP-Total and X-WP-TotalPages so paginated collections can be read. Keep caches/CDN responses consistent with the origin-specific headers and purge stale staging API responses after the correction.
4. Test the exact React staging origin and a disallowed origin. Do not change the live production site, add wildcard permissions, disable TLS validation, or enable cart/payment endpoints.

Localhost can keep using /store-api, so it does not need an additional backend allow-origin rule. Cart remains disabled; its prior development proxy support is retained for future work.

## Local testing (PowerShell)

```powershell
cd 'D:\Local Repository\anythingatsupun\anythingatsupun-main'
npm.cmd ci
node tests/productService.test.mjs
node tests/storeCartService.test.mjs
npm.cmd run build
npm.cmd run dev
```

Open the URL Vite prints (normally http://localhost:5173). Verify all original header categories, hero slides and promotions; shop and product detail images; search; CAMY/watches and electronics filters; out-of-stock states; and mobile at 390px and desktop at 1600px. Confirm API cart is disabled and local cart persists after refresh. Try checkout only to verify the existing no-submission notice; no real order/payment should be created. In DevTools Network, catalog requests should go through /store-api locally. Temporarily block /store-api requests in DevTools and reload to verify loading/error/retry UI without mock prices, then unblock.

For production-mode checks run npm.cmd run preview and open its printed URL. This serves dist without the development proxy and therefore requires backend CORS permission for that preview origin to actually load remote data; the intended deployment origin is https://react-stage.supuncompanies.com.

## cPanel deployment (manual only)

1. Confirm react-stage.supuncompanies.com already resolves to the intended hosting account. If it does not, stop and arrange staging DNS separately; this task did not change DNS.
2. In cPanel > Domains, identify or create ONLY react-stage.supuncompanies.com with its own document root (for example /home/ACCOUNT/react-stage). Disable sharing the main domain document root. Verify this path is neither the live site's root nor the staging WordPress root.
3. Ensure a valid TLS certificate covers react-stage.supuncompanies.com via the host's SSL/TLS Status/AutoSSL controls. Do not bypass certificate warnings.
4. Complete the staging backend CORS correction above before validating product loading on the deployed frontend.
5. Build using the commands above. Back up any existing files in the React staging document root. Upload the CONTENTS of dist (index.html, assets, .htaccess), not the parent dist folder, into that exact root using cPanel File Manager. Enable Show Hidden Files so .htaccess is included. Do not upload node_modules, source env files or credentials. No Node server is required for this static Vite build.
6. Open https://react-stage.supuncompanies.com. Test a direct /shop URL, a category URL and a real /product/ID URL; reload each to verify the included Apache SPA rewrite. A 404 on refresh means .htaccess/rewrite support needs hosting support. Do not replace any WordPress .htaccess file.
7. Inspect Network: catalog requests must target https://ats-stage.supuncompanies.com/wp-json/wc/store/v1, with successful CORS and HTTPS images. Verify desktop/mobile UI and error states. Confirm no cart mutations, checkout POSTs or payment sessions are sent.
8. Keep the previous React staging build as rollback; replace only that subdomain's static files if rollback is needed. Do not overwrite WordPress files or touch production settings.

## Performance and formatting repair

See STAGING-PERFORMANCE-REPORT.md and catalog-measurements.json for the latest changes, measurements, test coverage and redeployment steps.

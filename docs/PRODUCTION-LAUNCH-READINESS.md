# Production readiness ? final handoff, 8 December 2026

## 1. Completed work

- Fixed the HTTP 400 district mapping. The 25 code/name pairs were read from staging's public /cart/ wc_country_select_params country metadata, not guessed from province names. Both addresses now have a district selector; WooCommerce state receives CMB/GAL/etc. Existing province fields and styling are preserved. No product or category data changed.
- Real isolated staging test accepted CMB, returned one actual shipping rate, selected that rate and mapped WooCommerce totals. For the test product: LKR 145,000 subtotal + LKR 6,250 shipping = LKR 151,250 total. These are test observations, not hardcoded delivery fees.
- The explicit .env.staging build now enables verified guest cart and shipping preparation. Checkout submission and payments remain disabled. Legacy .env.production remains a staging artifact with cart/shipping enabled; use build:staging for review. .env.release contains no staging URLs and remains intentionally incomplete until a production backend is approved.
- Prepared, but did not activate, the built-in WooCommerce checkout-link approach. The pure link builder sends only product IDs, quantities and at most one validated coupon, never prices, contact data, payment secrets or Cart-Token. It rejects uncertain product types, variations/add-ons/extensions, duplicate product lines, oversized URLs and multiple coupons. No fetch or navigation function is implemented and the handoff constant remains false.
- Safely inspected checkout page metadata: public page ID 11 points to /checkout/. Did not render/open /checkout/, /checkout-link/, Store API checkout, order or payment endpoints. Classic page content and active gateway compatibility require the read-only server checks below.

The public Woo assets report version 11.1.0. The [versioned WooCommerce source](https://github.com/woocommerce/woocommerce/blob/11.1.0/plugins/woocommerce/src/Blocks/Domain/Services/CheckoutLink.php) supports checkout-link with product IDs, quantities and one coupon. [Official documentation](https://developer.woocommerce.com/docs/best-practices/urls-and-routing/checkout-urls/) describes the flow. Confirm registration/version on the actual server before use.

**Simplest proposed path:** explicit customer action to the Woo backend's /checkout-link/ with a supported React cart, then existing classic Woo checkout and installed payment plugins. The link replaces the existing Woo browser cart; it does not merge carts. Repeated use rebuilds quantities rather than incrementing them. Addresses, selected shipping and notes are not transferred by this core flow; Woo checkout must collect them and recalculate shipping, taxes, coupons and totals. Do not promise the previous numeric total will be preserved after destination/price changes. Warn/resolve any existing different Woo cart before activation. Use a separately reviewed session bridge only if variations/add-ons, multi-coupon or address/session continuity require it. This proposal has not been navigated or end-to-end certified.

## 2. Remaining launch blockers

1. Confirm the actual classic checkout content, guest setting, checkout-link registration and enabled gateway IDs/versions on staging. MPGS, KOKO and Payzy compatibility has not been certified; reuse their Woo plugins rather than rebuilding them. COD eligibility also requires verification. Keep all order/payment restrictions intact.
2. Supply a dedicated valid staging test coupon and its expected restrictions. Invalid coupon rejection is real-tested; successful discount/removal is mocked only. Never guess coupon codes or invent discounts.
3. Verify delivery eligibility/rates outside the tested Colombo district, separate delivery addresses, multiple packages and the classic checkout's district field visibility. Retain existing shipping settings; do not disable backend state validation. The React district snapshot must match the approved production backend too.
4. Complete server protection described below. Frontend locks and CORS do not prevent fake or duplicate orders. No backend protection is claimed installed by this work.
5. Approve a non-staging production Woo hostname/routing plan, HTTPS and strict production CORS. A separate Woo backend/checkout hostname is the least ambiguous arrangement for a React root domain. Do not overwrite the existing live WordPress document root. Release build activation remains blocked until configuration and later reviewed launch changes are complete.
6. Browser/mobile CORS/session testing, classic handoff and gateway sandbox end-to-end checks remain outstanding. Current authorization forbids order creation/payment testing; do not perform those checks until a separately approved safe test plan exists.

### Required WordPress changes ? staging only, not applied

- Preserve current server-side staging checkout/order/payment blocks. Confirm guest checkout is allowed without registration behind those blocks. No bypass or temporary disabling of security plugins.
- In a maintained staging-only integration/security plugin, enforce server validation on the actual classic checkout path (woocommerce_after_checkout_validation): real stock/quantity, allowed gateway, Woo totals, selected rate for each package, delivery eligibility, backend district code, postcode/address consistency, names, email and phone. Core Woo validations remain in place. Apply equivalent checks to any future custom handoff; keep Store API checkout blocked.
- Install/configure request-rate and bot controls for the actual classic wc-ajax=checkout path, checkout-link/handoff and any custom order entry point. Use server/session + IP limits with 429/Retry-After and a server-verified bot challenge. Keep challenge secrets in WordPress; respect shared-IP shoppers and provide a legitimate retry path. Do not treat mod_ratelimit bandwidth limits as request-rate protection.
- Add an atomic server-side idempotency key bound to guest/session + canonical cart/payload. Enforce uniqueness in persistent storage before order creation, return the prior result for identical retries, reject conflicting reuse, and define expiry/recovery. A transient or frontend disabled button alone is insufficient. Verify gateway signatures and process callbacks idempotently.
- Keep strict staging origin https://react-stage.supuncompanies.com with Content-Type/Cart-Token allowed and Cart-Token exposed on successful/error cart responses. Current isolated tests passed this policy. Add approved production origins only in a separately authorized cutover; never use wildcard CORS. Cart calls omit browser credentials.

## 3. Exact cPanel actions

### Staging review only ? safe to perform now

1. Build locally in anythingatsupun-main: npm run build:staging (Windows PowerShell: npm.cmd run build:staging). The completed artifact is dist.
2. cPanel > Domains: locate react-stage.supuncompanies.com and record its **actual document root**. Do not select anythingatsupun.lk or the staging WordPress root.
3. cPanel > File Manager > Settings > Show Hidden Files. Back up the current React staging document-root contents and .htaccess. Upload/extract **all contents of dist** into that React staging root, including index.html, assets/, other generated assets and hidden .htaccess. Do not nest a dist directory, upload .env/source/node_modules, or replace any WordPress files.
4. cPanel > SSL/TLS Status: confirm AutoSSL covers react-stage.supuncompanies.com and ats-stage.supuncompanies.com. Do not change production DNS, nameservers, mail records or document roots. No DNS change is needed for this existing staging review.
5. Verify the React shop/product/cart pages and direct refreshes; use synthetic contact details only. Calculate shipping, validate a supplied staging coupon, and verify ordering/payment controls remain disabled. Do not follow any checkout-link or open the backend checkout during this restricted test.

### Read-only staging WordPress inspection

In cPanel Terminal, first change to the WordPress document root listed for **ats-stage.supuncompanies.com** (not the React root or production). Run the guarded command below. It reads raw page content and settings; it never renders checkout or creates an order:

~~~sh
wp eval 'if (untrailingslashit(home_url()) !== "https://ats-stage.supuncompanies.com") { WP_CLI::error("Stop: this is not staging"); } $id=(int)get_option("woocommerce_checkout_page_id"); $content=get_post_field("post_content",$id); echo wp_json_encode(array("checkout_page"=>$id,"classic_shortcode"=>has_shortcode($content,"woocommerce_checkout"),"checkout_block"=>has_block("woocommerce/checkout",$content),"guest_checkout"=>get_option("woocommerce_enable_guest_checkout"),"woo_version"=>defined("WC_VERSION")?WC_VERSION:null,"checkout_link_class"=>class_exists("Automattic\\WooCommerce\\Blocks\\Domain\\Services\\CheckoutLink"),"checkout_link_rule"=>isset(get_option("rewrite_rules",array())["^checkout-link$"])),JSON_PRETTY_PRINT);' &&
wp plugin list --status=active --fields=name,version,status
~~~

Expected before the proposed classic route can be approved: classic_shortcode true (or verified equivalent template), guest_checkout yes, supported Woo version and registered checkout-link rule. Page builders may store checkout configuration outside post_content; inspect their editor without previewing checkout if this check is inconclusive. Share only these non-secret results with the backend developer. Do not dump gateway option arrays, private keys or customer data. If WP-CLI is unavailable, inspect the same settings/page source using staging WP Admin/cPanel with the maintainer; do not install random scripts to bypass restrictions.

### Future production and rollback ? not authorized to execute now

- Select/approve the production Woo backend hostname first. Provision its DNS A/AAAA to the host-approved address, HTTPS certificate, WordPress/checkout routing, callback allowlists and explicit frontend-origin CORS without disturbing the existing live site. Record original DNS/TTL, document roots, .htaccess and gateway callbacks. No IP address or future backend hostname has been invented here.
- Fill ignored .env.release.local with the approved HTTPS WordPress (/wp-json), Store API/cart (/wp-json/wc/store/v1) and media URLs using the existing variable names in .env.release. Never point production customers at staging. npm run build:production intentionally refuses missing/staging settings and unreviewed activation; do not bypass this guard. The current artifact is for staging only.
- After all blockers and separately approved sandbox order/payment tests pass, make a reviewed activation change, run tests/release build and place dist-production contents in an isolated release directory. Switch the document root/DNS only with explicit authorization. Keep WordPress admin/API/checkout/payment callbacks routed to WordPress; a catch-all SPA rewrite must not capture them.
- Rollback by restoring the previous document root/release and matching .htaccess, or the recorded DNS target, then purge relevant HTML/CDN caches. Keep the active Woo database and newly accepted orders intact. Do not restore an old database over new orders; reconcile in-flight payment callbacks and cart-session migration separately.

## 4. Files modified in this final task

- src/data/wooDistricts.ts (new), src/services/checkoutPreparation.ts, src/pages/CheckoutPage.tsx: authoritative district codes and selectors.
- src/services/classicCheckoutPreparation.ts (new), src/services/storeCartService.ts, src/types/commerce.ts: disabled, conservative classic-link preparation and cart metadata eligibility.
- .env.staging: verified cart/shipping activation only. .env.example/.env.production/.env.release: clarified comments; production URLs/activation are not silently changed.
- package.json; tests/guestCheckout.test.mjs; tests/checkoutCartPreparation.test.mjs; tests/classicCheckoutPreparation.test.mjs (new); tests/storeCartService.test.mjs; tests/testLoader.mjs; tests/verifyStagingCartPreparation.mjs: relevant regression/live verification updates.
- docs/STAGING-CART-PREPARATION-VERIFICATION.json; this existing report; README.md: updated evidence/status. Earlier workspace changes were preserved.

## 5. Test and build results

- All nine offline suites passed: cart service/synchronization, guest form, cart preparation, disabled classic handoff, production guard, product service, catalog render and image regressions. Final changed district validation and cart eligibility tests also passed.
- Real staging: synthetic CMB address accepted; real configured shipping rate returned and selected; authoritative total mapped; invalid coupon rejected; isolated cart confirmed empty. See STAGING-CART-PREPARATION-VERIFICATION.json. The previously passing cart add/update/remove/token-remount tests were reused rather than repeated.
- Mocked only: valid coupon discount/removal, alternative delivery address/rates, unsupported-cart handoff rejection and classic URL construction. No actual checkout handoff, order, draft order, gateway or payment request.
- npm run build:staging passes. Existing Vite >500 kB main-chunk warning is non-fatal. SPA .htaccess is retained. Real browser CORS enforcement/mobile appearance are not certified by Node/jsdom tests.

## 6. Safe to launch production?

**No.** Shipping mapping is fixed and real cart shipping calculations passed. Checkout activation, valid-coupon verification, gateway compatibility, backend protections and approved production infrastructure remain launch blockers. Nothing was deployed and no backend or production website was modified.

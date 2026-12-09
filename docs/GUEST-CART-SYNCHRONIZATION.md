# WooCommerce guest cart synchronization

## Status

Update after backend correction: real staging add/update/remove, token persistence and fresh-module React remount checks passed. See STAGING-CART-VERIFICATION.md and STAGING-CART-VERIFICATION.json for the latest evidence. Default activation remains off pending separate enablement and browser-engine verification. The earlier CORS blocker described below has been resolved. VITE_WOOCOMMERCE_CART_ENABLED is still false in .env.production, .env.local and .env.development.local. No application was deployed, no backend/security setting was changed, and no checkout endpoint was called.

## Earlier checks before backend correction (2026-12-08, Asia/Colombo)

Only GET /wp-json/wc/store/v1/cart and OPTIONS on cart/add-item, cart/update-item and cart/remove-item were used. No existing customer's token or browser cart was accessed. No live POST mutations or checkout calls were used.

- Fresh GET /cart with Origin: https://react-stage.supuncompanies.com, credentials omitted, redirect rejection and cache:no-store returned HTTP 200 and a Cart-Token, but no Access-Control-Allow-Origin. This was reproduced twice using the same no-store options as the application. The browser cannot read this response/token.
- A token-authenticated GET returned 200 with the correct Access-Control-Allow-Origin and Cart-Token in Access-Control-Expose-Headers. This verifies server token restoration outside the initial browser-bootstrap problem; it does not prove the first browser request works.
- Mutation OPTIONS preflights returned 200, the exact React staging allow-origin, POST in allowed methods, and Content-Type/Cart-Token among allowed headers.
- Vary: Origin,Accept-Encoding and Cache-Control: no-store were already present on the fresh GET. Expose headers included Cart-Token. The missing allow-origin header on that actual response remains the blocker.

Token values were not logged, printed, checked into files or included in this report. Live add/update/remove success was not verified because activation was stopped at this backend blocker.

## Implemented behavior

The existing Store API service retains absolute HTTPS validation, the existing development-only same-origin Vite route, token persistence scoped to API URL, credentials:omit, redirect:error, no-store responses, timeout handling and serialized operations. No API keys or secrets are used. Concurrent cart reads share one pending request; identical pending mutations share one operation. Different cart changes remain serialized. Cart POSTs are never automatically retried.

When configuration is enabled after the backend fix, StoreContext connects an anonymous cart without registration, imports saved local records, and exposes API line totals, subtotal, discount, shipping, taxes, fees and total. Add/update/remove consume the returned cart snapshot. Existing product/cart and guest checkout preview interfaces remain. A request-in-progress guard prevents concurrent UI mutations.

Local/server merge policy deliberately uses the HIGHER quantity when the same product already exists, rather than blindly adding both quantities. This avoids doubling a cart on refresh or retry; it is not a claim that separate local/server purchases can always be distinguished. Server-only products are retained. Multiple server lines matching the same saved product are not automatically merged because the local record format cannot represent all variation/extension distinctions. The local records remain available for review. Existing variation selection was not expanded by this task.

The fallback includes the locally saved items and the discovered server snapshot before migration begins. Initial connection failure or partial migration failure leaves the local cart active with server totals removed and a visible synchronization message. Unresolved product IDs/quantities remain saved even if their catalog data is unavailable; local edits do not discard those unresolved records. Prices are not fabricated for unresolved records.

Before a mutation, a persistent uncertainty marker and pre-request recovery backup are written. Success commits the returned snapshot to local fallback storage and clears the marker. If the response is lost or rejected, further server mutations stop until an explicit reload. On reload or page refresh, an uncertain operation is reconciled using GET only; it is never blindly reissued. Local records are preserved in a recovery backup before adopting the server snapshot. The UI warns that some saved items may only be in that backup and provides Restore saved local backup. It does not silently replay an ambiguous add/update/remove.

Intentional server removals persist to the normal local fallback. An explicit recovery restore may restore an earlier saved quantity or removed product, which is why it is a user action rather than automatic replay. Offline deletions are not automatically propagated against a conflicting server cart; review and adjust the server cart after reconnection.

Browser storage must be available to persist a recovery backup. Storage failures are surfaced and prevent beginning unsafe migration/mutations. Tokens remain scoped to the configured cart API URL. Do not clear browser storage while recovering customer cart items. Coordination is within one application/module instance; this is not a distributed multi-device locking protocol.

## Historical backend correction requirements (now verified at HTTP level)

Keep all staging security protections. Check the staging WordPress/security-plugin/reverse-proxy behavior that produces different CORS headers for a fresh cart versus a token-authenticated cart. If guest cart bootstrap is intentionally disallowed by policy, stop and obtain the operator's approved contract instead of bypassing it.

For an approved tokenless GET /wp-json/wc/store/v1/cart from https://react-stage.supuncompanies.com, the ACTUAL response must include:

    Access-Control-Allow-Origin: https://react-stage.supuncompanies.com
    Access-Control-Expose-Headers: Cart-Token
    Vary: Origin
    Cache-Control: no-store

Preserve existing exposed headers/Vary values; do not create duplicate allow-origin headers. Apply consistent origin handling to authorized cart GET responses and errors, not only OPTIONS or token-authenticated requests. Ensure no public/CDN cache serves another guest's cart or a response with incorrect origin headers.

The three existing mutation routes must retain exact-origin OPTIONS/POST permissions with Content-Type and Cart-Token allowed. Those preflight headers currently look correct, but real mutations still require a separately verified live test. Cookies/Access-Control-Allow-Credentials are not required by this credential-omitting token flow. Do not add wildcard origins, disable TLS/security validation, expose consumer/admin secrets, enable checkout, or remove WAF rules globally. No backend change was made by this task.

Do not use GET /checkout to discover fields or payment methods: it can create a draft order. All checkout, order creation, customer/address updates, coupons and payment operations remain unwired/disabled.

## Validation

- tests/guestCartSync.test.mjs: synthetic StoreContext/StrictMode integration, local/server merge without duplicate quantities or loss of server products, add/change/remove and returned totals, persisted backups, token restoration across module refresh, no replay after a lost mutation response, local fallback/reconnect and preservation of unloaded saved items.
- tests/storeCartService.test.mjs: HTTPS/disabled gates, token persistence/rotation, session/stock/network failures, shipping amounts, GET deduplication and identical mutation deduplication.
- tests/guestCheckout.test.mjs: guest form remains validation-only, all payment/order controls stay disabled, no commerce requests or customer-detail persistence.
- Existing catalogRender, productService and imageOptimization tests continue to pass.
- npm.cmd run build completes. Vite reports a non-fatal main-chunk warning above 500KB (about 148KB gzip).

All mutation tests use synthetic payloads and a mocked fetch. The subsequent live HTTP/React-remount checks passed as recorded in STAGING-CART-VERIFICATION.md. Full browser-engine CORS/visual/reload checks remain pending; default activation is still off.

## Next steps after operator correction

1. Verify a fresh GET /cart in an isolated test browser context with Origin https://react-stage.supuncompanies.com, no token and no existing customer data. Confirm readable Cart-Token and correct CORS. Verify token reuse/refresh, session expiry and rejected origins without weakening security.
2. Verify add one in-stock simple product, update quantity, remove it and retrieve totals using that isolated guest cart. Do not call any checkout, order or payment endpoint. Test missing/expired tokens, stock errors and an uncertain response. Do not use a customer's existing browser cart.
3. Only once those checks pass, set the public production configuration explicitly:

    VITE_WOOCOMMERCE_CART_ENABLED=true
    VITE_WOOCOMMERCE_CART_API_BASE_URL=https://ats-stage.supuncompanies.com/wp-json/wc/store/v1

For local-only testing the already existing Vite proxy can use /store-api in .env.development.local. It does not fix deployed cross-origin CORS and is not a bypass for backend route restrictions. Its flags were not enabled by this task.
4. Keep checkoutPreparation.CHECKOUT_SUBMISSIONS_ENABLED=false and checkoutRepository rejection unchanged. A cart flag must never enable orders/payments.
5. Rerun all tests and build. Review and manually upload only the React staging dist contents if desired: assets first (including optimized artwork and all chunks), then .htaccess and index.html last. Do not upload env files or modify either WordPress root. No deployment was performed.

## Modified files

- src/services/guestCartSync.ts: migration, fallback records, recovery marker and GET-only reconciliation.
- src/services/storeCartService.ts: pending-request deduplication; token/session transport retained.
- src/context/StoreContext.tsx: runtime local/connecting/remote state, backup commits, synchronization guards and recovery action.
- src/components/CartStatus.tsx: synchronization/fallback/unresolved-item messages and recovery/reload controls.
- src/components/Layout.tsx: do not claim the drawer is empty while saved items are unresolved.
- src/pages/Commerce.tsx: unresolved-cart state and preserve local checkout-preview navigation during a sync failure.
- tests/guestCartSync.test.mjs: synchronization/recovery integration tests.
- tests/storeCartService.test.mjs: pending GET/mutation deduplication tests.
- tests/testLoader.mjs: configurable test cart enablement and synchronization exports.
- README.md: updated fallback/reconciliation policy.
- docs/GUEST-CART-SYNCHRONIZATION.md: this report.

Production/development cart env flags, checkout preview logic, order creation and payment code were not enabled. No live website or WordPress backend setting was changed.

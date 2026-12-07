# Guest checkout preparation

## Prepared behavior

Guests can browse, use the existing local cart and open /checkout without registering or logging in. Existing optional authenticated-session address prefills remain; there is no account requirement and no new authentication request.

The responsive checkout keeps the existing desktop summary and mobile contact/delivery/payment steps. It includes first/last name, phone, email, country fixed to Sri Lanka, street address, province, city, postal code, optional separate recipient/shipping address, notes and coupon draft. Client checks cover required values (including whitespace-only input), name/address length, email format, Sri Lankan phone format, listed provinces and five-digit postcodes. Shipping address fields are required only when the different-address option is enabled. Server validation remains mandatory before any future order.

A Check details only action validates in browser memory and shows the staging-unavailable message. It sends nothing. A synchronous guard and last-validated form signature suppress duplicate successful previews. Editing fields clears that signature. No checkout details or coupons entered here are saved to localStorage or transmitted.

Order submission controls are disabled, all four prepared payment radios are disabled/unselected, and checkoutRepository.createCheckout always rejects. CHECKOUT_SUBMISSIONS_ENABLED is a hard-coded false preparation marker, not an environment switch that implements checkout. Changing a flag cannot create a working checkout integration. Production/development VITE_WOOCOMMERCE_CART_ENABLED remain false.

## Prices, coupons and shipping

The old checkout calculated a local SUPUN10 discount and 13% KOKO / 8% Payzy fee estimates. Those calculations were removed from checkout. Existing cart behavior was otherwise retained; a cart-page local coupon is not represented as an authoritative WooCommerce discount on this checkout.

In the current local-cart mode, the real API-backed product subtotal is shown; shipping, taxes and the final order total are explicitly uncalculated/unavailable. Coupon input is a draft only and applies no discount.

The existing Store API cart mapper now preserves package/rate IDs, method names, selected flags, price/tax amounts and currency from shipping_rates. Minor-unit conversion and invalid amounts are validated. StoreContext exposes that data without changing cart requests or mutations. If a verified remote cart is enabled in future, the page can show its returned rates and totals. They are clearly marked as an existing cart snapshot, not a quote for the newly entered address. Rate selection is disabled. No address, rate-selection, coupon or checkout call was added.

## WooCommerce integration still required

The official [Cart API](https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/cart/) returns cart totals and shipping packages/rates. Address updates and rate selection are cart operations, not a client-side shipping-price calculation. Before wiring these operations:

1. Backend operator must confirm guest checkout is permitted, supported Sri Lankan country/state codes and required address fields, shipping zones/methods, tax configuration and coupon validation. This task did not change any setting.
2. Verify the existing Cart-Token session across cart creation/restoration, quantities, variations and stock, trusted HTTPS, CORS for the exact React staging origin, token response-header exposure and existing backend security restrictions. Keep authorization/rate limits intact. No wildcard CORS, no security bypass, and no admin/consumer secrets in the browser.
3. Once separately authorized, synchronize the local cart with an authoritative WooCommerce cart, revalidate all products/prices/stock and map human-readable provinces to backend-supported state codes.
4. Integrate cart/update-customer for confirmed billing/shipping address, cart/select-shipping-rate for a valid returned package/rate, and cart/apply-coupon/remove-coupon for coupon handling. Consume each returned cart snapshot; never guess fees, tax, discounts, shipping availability or final totals. None of these new mutations is wired or enabled by this task.
5. Clear or revalidate quotes after address/cart/coupon changes. Handle unavailable delivery, multiple shipping packages, expired sessions and changed stock/prices. Do not reuse a snapshot as a quote for a different address. Distinguish rate tax from base shipping cost.

## Payment readiness

Cash on Delivery, MPGS, KOKO and Payzy are planned labels only. None is verified or usable. Their frontend keys are not asserted to be installed backend payment_method IDs. A WordPress gateway plugin being enabled does not prove support for a headless Store API checkout.

Before enabling any option, verify its actual gateway ID, installed plugin/version, Store API compatibility (or a properly secured server adapter), sandbox configuration, cart/currency/amount/shipping eligibility, required payment_data contract, hosted redirect/tokenization flow, webhook signature and reconciliation behavior, cancellation/failure recovery and duplicate protection. COD also needs server-side availability checks. Never collect card numbers or payment secrets in this React form.

The official [Checkout API](https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/checkout/) handles orders and payments. Even GET /checkout can create a draft order, so no checkout GET/PUT/POST was used for probing or field preparation. There were no live backend checkout tests, real orders, payment sessions, customer notifications or synthetic test orders.

## Blockers before real orders

- Authoritative guest/cart/address, shipping and coupon integration is not wired; current cart API remains disabled.
- Backend guest-checkout settings and state/address contract have not been verified.
- COD, MPGS, KOKO and Payzy headless integration/sandbox eligibility has not been verified.
- Server-side address, product, stock, price, totals, coupon and shipping validation must be enforced.
- Server-side idempotency/order deduplication, safe retry policy, payment reconciliation/webhooks, terms acceptance, error recovery and controlled approval to create orders are still required. The client preview guard does not substitute for server idempotency.
- Real-browser/mobile visual verification remains a manual check. Existing responsive CSS is retained, but DOM tests do not prove viewport rendering.

## Tests

Only synthetic fixtures were used, with an example.test email, zero-filled phone/postal values and synthetic addresses. No customer details were submitted remotely.

- tests/guestCheckout.test.mjs: guest access, validation, optional shipping requirements, duplicate preview submissions, four disabled payment choices, disabled order control, no invented local checkout discounts/fees/totals, no commerce requests and no stored customer data.
- tests/storeCartService.test.mjs: existing cart/token/security regressions plus authoritative shipping-rate mapping, selected flags, currency conversion and invalid-rate rejection.
- tests/catalogRender.test.mjs, productService.test.mjs, imageOptimization.test.mjs: existing catalog/product/image behavior.
- npm.cmd run build: TypeScript and Vite production build.

## Files changed

- src/pages/CheckoutPage.tsx: guest/staging messages, validation-only submission guard, optional coupon draft, disabled payments/orders, accurate uncalculated state and remote snapshot display.
- src/services/checkoutPreparation.ts: shared staging message, disabled marker, planned payment labels and pure client validation.
- src/services/cartCheckoutService.ts: explicit staging rejection for createCheckout; existing local-cart persistence retained.
- src/services/storeCartService.ts: preserve and validate returned shipping rates; no new endpoints or request methods.
- src/context/StoreContext.tsx: expose shipping-rate snapshots alongside existing totals.
- src/types/commerce.ts: shipping-rate snapshot type.
- src/styles.css: scoped staging/disabled-control and validation-preview styling.
- tests/guestCheckout.test.mjs: synthetic guest checkout regression coverage.
- tests/storeCartService.test.mjs: shipping-rate fixtures/checks.
- tests/testLoader.mjs: expose preparation helpers/repository to tests.
- docs/GUEST-CHECKOUT-PREPARATION.md: this handover.

No deployment, production website, WordPress configuration, backend restriction or payment credential was changed.

# Staging guest cart verification

Date: 2026-12-08 (Asia/Colombo). Evidence: STAGING-CART-VERIFICATION.json.

## Result

PASS: real staging guest-cart add, quantity update and removal were tested, not just mocks. Initial cart CORS now passes for https://react-stage.supuncompanies.com. The actual React StoreProvider and cart service were exercised against https://ats-stage.supuncompanies.com using one isolated, empty-storage jsdom guest context and a fresh module/provider remount.

The production and development cart flags remain false. This verification task does not enable synchronization by default or deploy the frontend. No application logic or backend setting needed changing for the verification.

## Isolation and safety

The harness creates fresh in-memory DOM/storage and uses credentials:omit with no existing browser cookies, account session or token. It refuses mutations until a tokenless cart GET is verified empty. It only allows the exact staging backend origin and an explicit catalog/cart GET, cart mutation POST and preflight OPTIONS allowlist. Checkout, orders, payments, other origins and authorization/cookie headers are rejected. No customer names, addresses, email, phone or payment details are used. Session token values are never printed or written to the report.

Only the new test guest cart was modified. It was confirmed empty after removal and again during cleanup. No production endpoint or existing customer cart was accessed.

## Actual live tests

| Check | Result |
|---|---|
| Fresh guest GET /cart | HTTP 200; empty cart; exact staging allow-origin; Cart-Token exposed |
| OPTIONS add/update/remove | HTTP 200; exact allow-origin; Content-Type and Cart-Token allowed |
| Public catalog/categories | HTTP 200; in-stock simple product and category data available |
| Add product 2699, quantity 1 | HTTP 201; item count 1; WooCommerce total LKR 145,000 |
| Update its quantity to 2 | HTTP 200; item count 2; WooCommerce total LKR 290,000 |
| Fresh module + React provider remount | Token restored from isolated storage; quantity 2 retained; no additional POST/import |
| Remove the item | HTTP 200; item count 0; total zero |
| Final GET and cleanup | HTTP 200; test guest cart empty |

Quantity counts, mapped subtotal and total were checked against the real API response and currency_minor_unit. The quantity-two line subtotal matched the returned unit price times two. No shipping fee or other price was invented. This only verifies this simple product/cart example; it does not certify every variation, pricing extension or shipping combination.

## Persistence and fallback

The first module/provider was unmounted and its query client cleared. A fresh bundled module and provider were then initialized against the same isolated storage. The restored token was sent on the cart GET, the saved quantity stayed two, and the POST count did not increase. This checks the new-module/storage behavior of a page refresh with a real backend cart.

This is not an actual browser-engine page refresh or visual/mobile test. HTTP allow-origin/expose headers were asserted, but jsdom/Node do not themselves enforce browser CORS. A full deployed browser reload remains a manual verification before activation. No user's real browser storage was used to avoid disturbing a customer cart.

After the real server cart was emptied, the harness deliberately threw an offline error BEFORE sending a cart GET. The provider switched to local mode, removed server totals and surfaced the error. Adding the same public product locally then preserved its ID/quantity without another server POST. These failure checks use synthetic transport failure; they do not claim the backend actually failed.

The existing mocked synchronization tests also verify ambiguous POST-response recovery without replay, local/server merge behavior, unloaded item preservation, concurrent request deduplication, refresh token restoration and fallback/reconnection. The cart service tests cover expired/missing tokens and other rejection paths. Long-duration live token expiry and multi-device concurrency were not tested.

## Checkout and activation

Checkout preview's disabled submission marker and always-rejecting checkout repository remain unchanged. Existing guest checkout tests verify all payment/order controls remain disabled and no customer data is transmitted or stored. The live allowlist never permits checkout/order/payment routes, including GET checkout.

No remaining CORS/token/session error was observed in the tested HTTP flow. The earlier first-response CORS blocker has been resolved. Remaining steps are a clean isolated browser-engine reload/CORS check, optional long-duration expiry checks, and explicit approval/configuration to enable cart synchronization. Leave all checkout/order/payment functionality disabled regardless of cart enablement.

If separately enabling after review, use the absolute HTTPS staging cart base and the existing cart flag, rebuild and manually deploy only the React staging dist contents. No configuration was enabled or deployed here.

## Tests/build

- Live: node tests/verifyStagingGuestCart.mjs --live (creates and empties one isolated staging guest cart; explicit opt-in required).
- Mocked/DOM regressions: guestCartSync.test.mjs, storeCartService.test.mjs, guestCheckout.test.mjs, catalogRender.test.mjs, productService.test.mjs, imageOptimization.test.mjs.
- npm.cmd run build: TypeScript/Vite production build.

The first live harness run passed all assertions and cleanup while emitting non-fatal React act scheduling warnings during standalone network probes. The probe waits were subsequently wrapped in act and syntax-checked. No application fix was needed. The live assertions/evidence are from the completed successful run; the six ordinary regression suites were rerun independently.

## Files changed in this verification task

- tests/verifyStagingGuestCart.mjs: explicit opt-in staging-only live harness and safe cleanup.
- tests/testLoader.mjs: export existing cart service to the harness.
- docs/STAGING-CART-VERIFICATION.json: sanitized actual endpoint/status/count evidence; no tokens.
- docs/STAGING-CART-VERIFICATION.md: this report.
- docs/GUEST-CART-SYNCHRONIZATION.md: updated status; earlier CORS failure marked historical.
- README.md: updated verification reference.

Existing uncommitted synchronization implementation changes were preserved. No production/development env flags, application cart/checkout logic or WordPress configuration were changed by this verification task.

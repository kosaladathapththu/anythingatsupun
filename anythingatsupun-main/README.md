<p align="center">
  <img src="readme-banner.svg" width="100%" alt="Anything at Supun — E-commerce Frontend" />
</p>

<p align="center"><b>Modern shopping • smooth browsing • responsive storefront</b></p>

<p align="center"><a href="https://www.anythingatsupun.lk/"><b>Visit existing live store</b></a></p>

> **Project status:** Frontend redevelopment in progress. The live store is the existing website, not a deployment of this repository.

<p align="center">
  <img src="https://img.shields.io/badge/React-Frontend-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
</p>

## About

**Anything at Supun** is a modern React storefront redesign for Supun Group of Companies, with a clean red-and-white shopping experience.

**Frontend includes:** Home and banner carousels, shop and categories, product details, filters, search, cart, wishlist, checkout UI and customer account UI.

## Frontend Scope

- Responsive desktop and mobile shopping experience
- Reusable product, category and promotional components
- Cart, wishlist, search and checkout interfaces
- Commerce service interfaces prepared for backend integration

My focus is frontend development; WordPress/WooCommerce backend integration is a separate workstream.

## Tech Stack

`React` · `TypeScript` · `Vite` · `CSS`

## Run Locally

```bash
npm ci
# Copy .env.example to .env.local before starting the development server.
npm run dev
npm run build
```

## Integration Status

Products and categories load from the public WooCommerce Store API. Accounts, order creation and payments remain unconnected. Copy `.env.example` to `.env.local` for the local HTTP staging proxy. Production builds must set `VITE_WOOCOMMERCE_STORE_API_PRODUCTION_BASE_URL` to an absolute HTTPS Store API base (normally ending in `/wp-json/wc/store/v1`), including when using a same-origin production reverse proxy. An existing absolute HTTPS `VITE_WOOCOMMERCE_STORE_API_BASE_URL` is also accepted. The development-only `/store-api` value is never used in production. Set `VITE_WOOCOMMERCE_MEDIA_BASE_URL` to the backend origin for relative images; use `VITE_WOOCOMMERCE_MEDIA_PRODUCTION_BASE_URL` for an explicit HTTPS production media origin. Insecure or invalid media uses the existing image placeholder. No admin keys are required.

📄 [Backend API Handover](docs/API-INTEGRATION-HANDOVER.md) · 🌐 [Existing Live Store](https://www.anythingatsupun.lk/)

---

<p align="center"><b>Discover • Shop • Checkout</b></p>

### Prepared Store API cart

Cart integration remains disabled by default. Set VITE_WOOCOMMERCE_CART_ENABLED=true only after a trusted staging HTTPS endpoint is available, and set VITE_WOOCOMMERCE_CART_API_BASE_URL to its absolute HTTPS Store API base. For local development, set those two variables to `true` and `/store-api` respectively in `.env.development.local`, with `WOOCOMMERCE_PROXY_TARGET=https://ats-stage.supuncompanies.com`. Vite forwards cart requests and Cart-Token headers to the HTTPS backend without browser CORS. Relative cart URLs are rejected in production. When disabled, the existing local cart remains active; Initial synchronization failures retain the saved local cart as a fallback. Uncertain mutations require a GET-only reconciliation before more server changes; a recovery backup is retained. Local/server migration uses the higher saved quantity for an existing product instead of blindly adding quantities. See [guest cart synchronization](docs/GUEST-CART-SYNCHRONIZATION.md) for staging verification results and recovery rules.

The headless session uses Cart-Token (so no Nonce is required), scoped to the API URL and persisted across refreshes. For direct HTTPS requests, configure backend CORS to allow the frontend origin, Content-Type and Cart-Token request headers, and expose Cart-Token response headers. Redirects are rejected. Expired sessions require an explicit reload; failed mutations are never automatically replayed. Do not store admin keys or server nonces in VITE variables.

Enabled carts use WooCommerce line totals and cart totals. Local coupon and payment fee estimates do not alter those totals. Checkout submission, customer/address updates, coupon submission, authentication and payments are not implemented.

## Production launch preparation

See [production readiness, blockers and manual deployment/rollback checklist](docs/PRODUCTION-LAUNCH-READINESS.md). `npm test` runs offline regression suites. `npm run build:staging` builds the staging site; existing `npm run build` remains a staging artifact. `npm run build:production` is deliberately blocked until an approved non-staging backend is configured. The explicit staging build enables verified guest-cart and shipping preparation using actual WooCommerce district codes. Classic checkout handoff and all order/payment submission remain disabled. Checkout/orders/payments remain disabled. Nothing is deployed automatically.

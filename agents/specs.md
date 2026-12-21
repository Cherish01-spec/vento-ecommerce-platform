# Vento — Master Specs

## Locked Decisions
- **Brand:** Vento (single-brand, multi-category storefront — no third-party sellers)
- **Stack:** MERN — `frontend/` (React + Vite) + `backend/` (Node.js + Express + Mongoose / MongoDB)
- **Scope:** Full Showcase (multi-category catalog, dynamic SKU variants, guest+DB cart, coupons, atomic stock reservations, low-stock alerts, wishlist, verified-purchase reviews, PDFKit invoices, Staff & Admin dashboards, analytics)
- **Payments:** Stripe Sandbox or `DEMO_SIM`, plus `COD` (see checkout rules below).
- **Auth:** `/login` → `/verify-otp` in both modes. Demo accounts, `/demo-credentials`, OTP echoes and the simulator require `DEMO_MODE=true`.
- **Theme:** Theme 11 — Hyper-Liquid Chroma & Neon (Light + Dark)

## MongoDB Collections (`*Cents` integer money only)
- `users`: `name`, `email` (normalized, unique), `passwordHash`, `role`, `isActive`, `isDemo`, `authVersion`
- `otp_sessions`: `userId`, `pendingTokenHash` (unique), `otpHash`, `attempts`, `sentAt`, `demoMode`, `expiresAt` (5 min TTL)
- `categories`: `name`, `slug` (unique), `parentId` (acyclic), `attributeTemplates[]`
- `products`: `title`, `slug` (unique), `description`, `brand`, `categoryId`, `tags[]`, `ratingAvg`, `ratingCount`, `isActive` (text index on title/brand/description)
- `product_variants`: `productId`, `sku` (unique), `attributes` (Map/JSON), `priceCents`, `compareAtCents`, `stockQty`, `reservedQty`, `lowStockThreshold`, `images[]`, `isActive`, `attributeKey` (normalized, unique per product)
- `carts`: `userId` (unique), `items[{ variantId, quantity }]`, `mergeKeys[]`
- `wishlists`: `userId` (unique), `productIds[]` (set)
- `addresses`: `userId`, `label`, `recipientName`, `phone`, `line1`, `line2`, `city`, `state`, `postalCode`, `country`, `isDefault` (partial unique index on userId when true)
- `stock_reservations`: `checkoutId` (unique order ID), `userId`, `items[{ variantId, quantity }]`, `status` (`HELD|COMMITTED|RELEASED`), `expiresAt` (index status + expiry, no TTL deletion)
- `coupons`: `code` (unique uppercase), `type` (`PERCENT|FIXED`), `percent` (1–100) or `valueCents` respectively, `minSubtotalCents`, `maxDiscountCents`, `maxUses`, `usedCount`, `perUserLimit`, `expiresAt`, `isActive`
- `orders`: `orderNumber` (unique), `userId`, `items[]` (productId, variantId, SKU, title, attributes, quantity, unitPriceCents snapshots), `currency`, `subtotalCents`, `discountCents`, `shippingCents`, `taxCents`, `totalCents`, `couponCode`, `shippingAddressSnapshot`, `paymentMethod`, `paymentStatus`, `orderStatus`
- `payments`: `orderId` (unique), `userId`, `idempotencyKey` (unique per user), `requestHash`, `provider`, `providerSessionId` (unique sparse), `amountCents`, `currency`, `status` (mirrors order paymentStatus)
- `reviews`: `userId`, `productId`, `orderId`, `rating` (1–5), `title`, `body`, `isVerifiedPurchase` (unique `userId+productId`)

## REST API Contract
Use the `backend.md` envelope except for PDF downloads and provider acknowledgments. `400` for malformed IDs, nonpositive cart quantities/prices, negative stock or fractional counts/cents. `401` unauthenticated, `403` forbidden role, `404` missing or unowned, `409` conflict.

- **Health (Public):** `GET /api/health` -> `{ ok: true, data: { status, demoMode, paymentMode } }`
- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/verify-otp`, `POST /api/auth/resend-otp`, `POST /api/auth/logout`, `GET /api/auth/me`
- **Demo (`DEMO_MODE=true`):** `GET /api/demo/credentials` (`404` when `DEMO_MODE=false`)
- **Catalog (Public):** `GET /api/categories`, `GET /api/products?q=&category=&brand=&minPrice=&maxPrice=&attrs=&inStock=&sort=&page=`, `GET /api/products/:slug`, `GET /api/products/:id/reviews`
- **Customer (Auth):** `GET/PUT/DELETE /api/cart`, `POST /api/cart/merge`, `GET/POST /api/wishlist`, `DELETE /api/wishlist/:productId`, `GET/POST /api/addresses`, `PATCH/DELETE /api/addresses/:id`
- **Checkout & Pay:** `POST /api/coupons/validate`, `POST /api/checkout/session`, `POST /api/checkout/demo-confirm` (`DEMO_SIM` only), `POST /api/payments/webhook` (raw body)
- **Orders & Reviews:** `GET /api/orders`, `GET /api/orders/:orderNumber`, `POST /api/orders/:orderNumber/cancel`, `GET /api/orders/:orderNumber/invoice`, `POST /api/products/:id/reviews`
- **Staff (`STAFF|ADMIN`):** `GET /api/staff/inventory?lowStockOnly=true`, `PATCH /api/staff/variants/:id/stock`, `GET /api/staff/orders`, `PATCH /api/staff/orders/:id/status`, `PATCH /api/staff/products/:id`
- **Admin (`ADMIN`):** Under `/api/admin`, `GET/POST` collections and `GET/PATCH/DELETE /:id` members for `products`, `categories`, `variants`, `coupons`. `GET /users`, `PATCH /users/:id` (role/status), `GET /analytics`. Retire referenced SKUs/products, reject removal of nonempty categories.

## Access and data rules
- Register as `CUSTOMER` only. Login returns `pendingToken`, `expiresAt`, demo-only `demoOtp`. Verify token + six digits once atomically before issuing JWT. Reject mode changes, expiry or five failures regardless of TTL cleanup. Resend after 60s rotates both hashes without resetting failures. Throttle by account/IP.
- With demo off, disable demo accounts and links, return `404` for credentials/demo-confirm and send OTP by SMTP (`503` if unavailable). Check active user, demo eligibility and current role at verification and every protected request including `me` and logout. Logout increments `authVersion` to revoke prior JWTs.
- Staff inherit customer rights, admins inherit staff rights. Require auth for coupon validation, checkout and customer routes. Scope customer data to its owner. Staff may access any invoice and edit only product title, description and images of its own variants via product PATCH. Never reduce stock below reserved. Low stock = available ≤ threshold.
- Public filters (price in cents, attributes, stock) must match one active SKU of an active product. Cart PUT replaces, DELETE clears. After OTP merge quantities by variant once per merge key, clearing guest data only on success. Verify reviews against an owned delivered order containing the product before updating ratings.

## Checkout and fulfillment
- Health `paymentMode` = `STRIPE` with test key + webhook secret. Blank key → `DEMO_SIM` only in demo mode, else `COD`. Always allow COD. Reject live/incomplete Stripe config and unavailable methods. Verify Stripe webhooks by signature over raw body before JSON parsing, without a customer JWT.
- Session requires `addressId`, `paymentMethod` and an `Idempotency-Key` header. `couponCode` is optional. Replay identical requests per user, reject key reuse with changed input. Return `orderNumber`, statuses and Stripe URL if applicable. Poll own order after redirect.
- In one replica-set transaction snapshot owned address and repriced cart in `PAYMENT_CURRENCY`, create order/payment and reserve all SKUs or none (`stockQty - reservedQty >= quantity`). Recheck coupon validity, minimum and global/per-user limits here. Count held uses, reverse once on failure/cancellation. Floor percentage discounts to cents, cap at subtotal and coupon maximum. Total = subtotal − discount + shipping + tax.
- Online starts `PENDING_PAYMENT` / `PENDING`. Demo-confirm takes own simulator `orderNumber` + `SUCCESS|DECLINE|PENDING`. Pending never extends expiry. Stripe requires a matching paid session, amount and currency. Deduplicate transitions atomically across retries and distinct events. Scope provider keys by user and operation. Retry provider calls outside transactions.
- Commit an unexpired hold once, decrement stock and reserved, and mark `CONFIRMED`. Online success and zero totals are `PAID` (skip charging zero). Positive COD commits immediately as `DUE`, paid at delivery. Staff advance only `CONFIRMED → SHIPPED → DELIVERED`.
- Terminal failure, hold expiry (15 min default, release job) or owner cancellation before shipment → `CANCELLED`. Mark unpaid payments `FAILED`, `EXPIRED` or `CANCELLED` respectively. Release held units or restore committed stock once with coupon/payment updates. Refund paid cancellations and late settlements idempotently (`REFUND_PENDING → REFUNDED`), never reopen orders. Revenue counts settled, uncancelled sales only.

## Theme 11 CSS Tokens (`frontend/src/styles/tokens.css`)
Persist Light (default) or Dark in `localStorage`. Match SVGs to the surface and follow `frontend.md` accent rules. White on pink measures 3.78:1, so reserve it for large text (24px or 19px bold). Use solid neutral label backgrounds for smaller text on pink or gradients. Check both themes at 390/768/1280px+.

```css
:root {
  --vento-pink: #ff007f;
  --vento-cyan: #00e5ff;
  --vento-lime: #a3e635;
  --vento-obsidian: #05050a;
  --vento-chroma-grad: linear-gradient(120deg, #ff007f 0%, #00e5ff 55%, #a3e635 100%);
  --bg-page: #f7f8fc;
  --bg-surface: #ffffff;
  --bg-elevated: #eef1f8;
  --border-subtle: #dde2ee;
  --text-primary: #0b0d17;
  --text-muted: #525b70;
  --on-cyan: #05050a;
  --on-lime: #05050a;
  --on-pink: #ffffff;
}
[data-theme="dark"] {
  --bg-page: #05050a;
  --bg-surface: #0e101c;
  --bg-elevated: #171a2b;
  --border-subtle: #262b44;
  --text-primary: #f4f6fb;
  --text-muted: #98a2bd;
  --on-cyan: #05050a;
  --on-lime: #05050a;
  --on-pink: #ffffff;
}
```

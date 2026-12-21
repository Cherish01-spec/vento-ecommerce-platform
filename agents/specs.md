# Vento — Master Specs

## Locked Decisions
- **Brand:** Vento (single-brand, multi-category storefront — no third-party sellers)
- **Stack:** MERN — `frontend/` (React + Vite) + `backend/` (Node.js + Express + Mongoose / MongoDB)
- **Scope:** Full Showcase (multi-category catalog, dynamic SKU variants, guest+DB cart, coupons, atomic stock reservations, low-stock alerts, wishlist, verified-purchase reviews, PDFKit invoices, Staff & Admin dashboards, analytics)
- **Payments:** Dual-mode `STRIPE` Sandbox (when key set) / `DEMO_SIM` (default zero-key modal) + `COD`
- **Auth:** RBAC (`CUSTOMER`, `STAFF`, `ADMIN`), `/login`, `/demo-credentials`, `/verify-otp` (`DEMO_MODE=true` gated)
- **Theme:** Theme 11 — Hyper-Liquid Chroma & Neon (Light + Dark)

## MongoDB Collections (`*Cents` integer money only)
- `users`: `name`, `email` (unique), `passwordHash`, `role`, `isActive`, `isDemo`
- `otp_sessions`: `userId`, `pendingTokenHash` (unique), `otpHash`, `attempts`, `expiresAt` (TTL ~5 min)
- `categories`: `name`, `slug` (unique), `parentId`, `attributeTemplates[]`
- `products`: `title`, `slug` (unique), `description`, `brand`, `categoryId`, `tags[]`, `ratingAvg`, `ratingCount`, `isActive` (text index on title/brand/description)
- `product_variants`: `productId`, `sku` (unique), `attributes` (Map/JSON), `priceCents`, `compareAtCents`, `stockQty`, `reservedQty`, `lowStockThreshold`, `images[]`
- `carts`: `userId` (unique), `items[{ variantId, quantity }]`
- `wishlists`: `userId` (unique), `productIds[]`
- `addresses`: `userId`, `label`, `recipientName`, `phone`, `line1`, `line2`, `city`, `state`, `postalCode`, `country`, `isDefault`
- `stock_reservations`: `checkoutId`, `userId`, `items[{ variantId, quantity }]`, `status` (`HELD|COMMITTED|RELEASED`), `expiresAt`
- `coupons`: `code` (unique uppercase), `type` (`PERCENT|FIXED`), `value`, `minSubtotalCents`, `maxDiscountCents`, `maxUses`, `usedCount`, `perUserLimit`, `expiresAt`, `isActive`
- `orders`: `orderNumber` (unique), `userId`, `items[]` (snapshots), `subtotalCents`, `discountCents`, `shippingCents`, `taxCents`, `totalCents`, `couponCode`, `shippingAddressSnapshot`, `paymentMethod`, `paymentStatus`, `orderStatus`
- `payments`: `orderId`, `idempotencyKey` (unique), `provider`, `providerSessionId` (unique sparse), `amountCents`, `status`
- `reviews`: `userId`, `productId`, `orderId`, `rating` (1–5), `title`, `body`, `isVerifiedPurchase` (unique `userId+productId`)

## REST API Contract
- **Health (Public):** `GET /api/health` -> `{ ok: true, data: { status, demoMode, paymentMode } }`
- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/verify-otp`, `POST /api/auth/resend-otp`, `POST /api/auth/logout`, `GET /api/auth/me`
- **Demo (`DEMO_MODE=true`):** `GET /api/demo/credentials` (`404` when `DEMO_MODE=false`)
- **Catalog (Public):** `GET /api/categories`, `GET /api/products?q=&category=&brand=&minPrice=&maxPrice=&attrs=&inStock=&sort=&page=`, `GET /api/products/:slug`, `GET /api/products/:id/reviews`
- **Customer (Auth):** `GET/PUT/DELETE /api/cart`, `POST /api/cart/merge`, `GET/POST/DELETE /api/wishlist`, `GET/POST/PATCH/DELETE /api/addresses`
- **Checkout & Pay:** `POST /api/coupons/validate`, `POST /api/checkout/session`, `POST /api/checkout/demo-confirm` (`DEMO_SIM` only), `POST /api/payments/webhook` (raw body)
- **Orders & Reviews:** `GET /api/orders`, `GET /api/orders/:orderNumber`, `POST /api/orders/:orderNumber/cancel`, `GET /api/orders/:orderNumber/invoice`, `POST /api/products/:id/reviews`
- **Staff (`STAFF|ADMIN`):** `GET /api/staff/inventory?lowStockOnly=true`, `PATCH /api/staff/variants/:id/stock`, `GET /api/staff/orders`, `PATCH /api/staff/orders/:id/status`, `PATCH /api/staff/products/:id`
- **Admin (`ADMIN`):** `POST/DELETE /api/admin/products`, `POST/PATCH/DELETE /api/admin/categories`, `POST/PATCH/DELETE /api/admin/variants`, `GET/POST/PATCH/DELETE /api/admin/coupons`, `GET /api/admin/analytics`, `GET/PATCH /api/admin/users`

## Theme 11 CSS Tokens (`frontend/src/styles/tokens.css`)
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

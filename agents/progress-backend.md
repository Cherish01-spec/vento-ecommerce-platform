# Vento — Backend Progress Tracker (`backend/`)

> Model tag format on completed items: `- [x] task — *(by: Tool / Model, YYYY-MM-DD)*`

## Phase 1 — Foundation & Config
- [x] Initialize `backend/package.json` (Express, Mongoose, dotenv, cors, helmet, morgan, zod, cookie-parser, Stripe SDK) — *(by: Codex / GPT-6, 2026-12-21)*
- [x] Add `src/config/env.js`, `db.js`, `stripe.js` (nullable when blank), `errorHandler.js`, and `GET /api/health` — *(by: Codex / GPT-6, 2026-12-21)*
- [x] Add starter `src/seed/seedUsers.js` (matching `agents/credentials.md`) and `src/seed/seedData.js` — *(by: Codex / GPT-6, 2026-12-21)*

## Phase 2 — RBAC Auth & Demo OTP
- [x] `User` and `OtpSession` (TTL ~5 min) models + `otpService` (`DEMO_MODE` toggle) — *(by: Codex / GPT-6, 2026-12-21)*
- [x] Routes: `/register`, `/login`, `/verify-otp`, `/resend-otp`, `/logout`, `/me` + `auth.js` & `requireRole` — *(by: Codex / GPT-6, 2026-12-21)*
- [x] `GET /api/demo/credentials` (`404` when `DEMO_MODE=false`) — *(by: Codex / GPT-6, 2026-12-21)*

## Phase 3 — Catalog & Dynamic Variants
- [x] `Category`, `Product`, `ProductVariant` models + indexes — *(by: Codex / GPT-6, 2026-12-21)*
- [x] Public catalog routes (nested categories, text search, dynamic attribute filters, sort, pagination) — *(by: Codex / GPT-6, 2026-12-21)*
- [x] Enriched `Product` schema (`highlights`, `details`, `serviceBadges`, `deliveryEstimateDays`, `dealBadge`), seeded reviews across 120 products (`reviews.js`), and `GET /api/products/:slug` active `offers` + `ratingSummary` — *(by: Antigravity / Gemini Hydrogen (High), 2026-12-22)*

## Phase 4 — Cart, Coupons, Reservations & Payments
- [x] `Cart`, `Wishlist`, `Address`, `Coupon`, `StockReservation`, `Order`, `Payment`, `Review` models — *(by: Codex / GPT-6, 2026-12-21)*
- [x] `stockService` (atomic reserve/commit/release + expired-hold cleanup job) — *(by: Codex / GPT-6, 2026-12-21)*
- [x] `paymentAdapter` (`STRIPE` Sandbox vs `DEMO_SIM` auto-switch + `COD`, idempotent confirm, raw-body webhook) — *(by: Codex / GPT-6, 2026-12-21)*
- [x] Cart merge, coupon validation, checkout session, and demo-confirm endpoints — *(by: Codex / GPT-6, 2026-12-21)*

## Phase 5 — Orders, Invoices, Reviews, Staff & Admin APIs
- [x] Order history, cancel (restores stock), PDFKit `invoicePdf.js`, verified-purchase reviews — *(by: Antigravity / Gemini Hydrogen (High), 2026-12-21)*
- [x] Authenticated atomic review helpfulness voting (`Review.votes`, `POST /api/reviews/:id/vote`, `optionalAuth` `userVote` on review GETs) — *(by: Antigravity / model-not-exposed, 2026-12-22)*
- [x] Zero-key geo-coordinate order route tracking (`Order.tracking` route/stops/events with `[lng, lat]`, `routeNetwork.js` godowns + Nominatim fallback, staff hub updates & legacy route synthesis) — *(by: Antigravity / model-not-exposed, 2026-12-22)*
- [x] Staff endpoints (`/inventory`, `/variants/:id/stock`, `/orders`, `/orders/:id/status`, `/products/:id`) — *(by: Antigravity / Gemini Hydrogen (High), 2026-12-21)*
- [x] Admin endpoints (product/category/variant CRUD, coupons, analytics aggregations, users) — *(by: Antigravity / Gemini Hydrogen (High), 2026-12-21)*

## Phase 6 — Tests & Hardening
- [x] INR pricing, legacy conversion, paise calculations, invoice, analytics and settlement checks — *(by: Codex / GPT-6, 2026-12-22)*
- [ ] Integration checks: overselling race, duplicate webhook idempotency, Staff->Admin `403`, `DEMO_MODE=false`
- [ ] Verify clean server boot, validation rejection (`400`), and no committed secrets

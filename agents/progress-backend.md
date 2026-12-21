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

## Phase 4 — Cart, Coupons, Reservations & Payments
- [ ] `Cart`, `Wishlist`, `Address`, `Coupon`, `StockReservation`, `Order`, `Payment`, `Review` models
- [ ] `stockService` (atomic reserve/commit/release + expired-hold cleanup job)
- [ ] `paymentAdapter` (`STRIPE` Sandbox vs `DEMO_SIM` auto-switch + `COD`, idempotent confirm, raw-body webhook)
- [ ] Cart merge, coupon validation, checkout session, and demo-confirm endpoints

## Phase 5 — Orders, Invoices, Reviews, Staff & Admin APIs
- [ ] Order history, cancel (restores stock), PDFKit `invoicePdf.js`, verified-purchase reviews
- [ ] Staff endpoints (`/inventory`, `/variants/:id/stock`, `/orders`, `/orders/:id/status`, `/products/:id`)
- [ ] Admin endpoints (product/category/variant CRUD, coupons, analytics aggregations, users)

## Phase 6 — Tests & Hardening
- [ ] Integration checks: overselling race, duplicate webhook idempotency, Staff->Admin `403`, `DEMO_MODE=false`
- [ ] Verify clean server boot, validation rejection (`400`), and no committed secrets

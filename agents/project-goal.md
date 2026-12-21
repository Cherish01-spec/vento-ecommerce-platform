# Vento — Detailed Project Goal & Product Vision

## 1. Mission & Product Summary
**Vento** (`vento-ecommerce-platform`) is an open-source, production-grade **single-brand, multi-category e-commerce platform** built on the MERN stack (React + Vite, Node.js + Express, MongoDB + Mongoose).

The goal is to build a realistic, portfolio-ready storefront and operations suite—not a toy shopping cart—that anyone can clone, run locally with zero paid API keys, or deploy live with Stripe Sandbox, demonstrating real e-commerce engineering: dynamic SKU variants, concurrency-safe stock reservations, RBAC with Demo OTP verification, idempotent checkout, PDF receipts, and role-based Staff/Admin dashboards.

## 2. Target Users & Core Journeys
- **Guest Shopper:** Discovers products across categories, uses URL-synced search and dynamic attribute filters, inspects live SKU variants and stock badges, and builds a `localStorage` cart before signing in.
- **Registered Customer (`CUSTOMER`):** Logs in via email/password + 6-digit OTP, automatically merges their guest cart, manages shipping addresses and wishlists, applies coupons, checks out via Stripe Sandbox, Zero-Key Demo Simulator, or COD, tracks or cancels orders, downloads PDFKit invoices, and submits verified-purchase reviews (only after `DELIVERED`).
- **Operations Staff (`STAFF`):** Monitors low-stock alerts, adjusts variant inventory, updates order fulfillment statuses (`CONFIRMED` -> `SHIPPED` -> `DELIVERED`), and edits product copy/images—strictly blocked from Admin-only actions.
- **Store Administrator (`ADMIN`):** Full control over categories, products, variants, coupons, user roles/status, and revenue/order/category analytics.
- **Open-Source Evaluators & Recruiters:** Can immediately test all three roles safely via `/demo-credentials` (copyable IDs/passwords) and copyable Demo OTP codes when `DEMO_MODE=true`, with zero risk of real charges.

## 3. Core Engineering Pillars (What Makes Vento Stand Out)
1. **Zero-Friction Dual-Mode Payments:** Automatically uses Stripe Sandbox when `STRIPE_SECRET_KEY` is provided, and seamlessly falls back to a built-in Demo Checkout Simulator (`Success / Decline / Pending`) plus Cash on Delivery (`COD`) when keys are blank.
2. **Overselling Protection & Financial Accuracy:** All monetary math runs in integer smallest-currency units (`*Cents`) on the server; stock uses atomic conditional reservations (`stockQty - reservedQty >= qty`) with TTL expiry cleanup; payment confirmation and webhooks are strictly idempotent; order line items and shipping addresses are snapshotted at purchase time.
3. **Production-Style Security & Demo Isolation:** Server-enforced RBAC (`CUSTOMER`, `STAFF`, `ADMIN`), hashed OTP sessions with TTL expiry and attempt caps, strict request validation (`400` on negative quantities/prices), and a single `DEMO_MODE=false` switch that cleanly disables `/api/demo/credentials`, `demoOtp` echoes, and `/api/checkout/demo-confirm`.
4. **Distinct Visual Identity (Theme 11 — Hyper-Liquid Chroma & Neon):** Crisp Light and Dark themes (`#FF007F`, `#00E5FF`, `#A3E635`, `#05050A`) using chroma accents for brand personality while keeping product grids, tables, and checkout forms clean, flat, and high-contrast.

## 4. Explicit Non-Goals (Out of Scope)
- Multi-vendor / third-party seller marketplace payouts or seller onboarding.
- Live real-money payment processing in default demo deployments.
- Mobile native apps (responsive web for 390px, 768px, and 1280px+ is the target).
- Complex external CMS or ERP integrations.

## 5. Definition of Done (Release Criteria)
- Every feature across Phases 1–6 checked off in `agents/progress-backend.md` and `agents/progress-frontend.md`.
- Automated checks pass for overselling race conditions, duplicate webhook/confirm idempotency, `STAFF -> ADMIN` `403` enforcement, input validation (`400`), and `DEMO_MODE=false` isolation.
- Clean `npm run build` in `frontend/`, clean server boot in `backend/`, zero committed `.env` secrets, and polished Light/Dark UI across mobile, tablet, and desktop.

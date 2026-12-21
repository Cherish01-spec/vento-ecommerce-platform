# Vento — Backend Rules (`backend/`)

Follow `agents/README.md`. Track tasks in `agents/progress-backend.md`.

- **Layers inside `backend/src/`:** `config/`, `models/`, `middleware/`, `routes/`, `controllers/`, `services/`, `jobs/`, `seed/`.
- **Validation & errors:** Validate params, queries, and bodies before controllers run; reject negative quantities, zero/negative prices, and malformed ObjectIds with `400`. Envelope: `{ ok: true, data }` or `{ ok: false, error: { code, message, details? } }` via `middleware/errorHandler.js`.
- **RBAC (`CUSTOMER`, `STAFF`, `ADMIN`):** Enforce via `auth.js` + `requireRole(...)` on every protected route.
  - `STAFF`: customer rights + stock adjustments, low-stock alerts, order fulfillment statuses, product copy/images. Blocked from creating/deleting products/categories, coupons, analytics, and user roles.
  - `ADMIN`: full access.
- **Demo OTP:** Store only hashed OTP + hashed pending token in `OtpSession` (cap attempts, TTL ~5 min). Return `demoOtp` and mount `/api/demo/credentials` only when `DEMO_MODE=true`. Keep `seedUsers.js` synced with `agents/credentials.md`.
- **Money & stock:** Integer `*Cents` only; compute subtotal, discount, shipping, tax, and total server-side. Reserve stock with atomic `findOneAndUpdate` checking `{ $expr: { $gte: [{ $subtract: ['$stockQty', '$reservedQty'] }, qty] } }`; use transactions on replica sets (e.g., MongoDB Atlas) for multi-item commits. Snapshot order items and shipping address at checkout.
- **Payments (`paymentAdapter.js`):** Auto-select `STRIPE` Sandbox when `STRIPE_SECRET_KEY` is set, else `DEMO_SIM` (`DEMO_MODE=true`), plus `COD`.
  - Omit `payment_method_types` on newer Stripe API versions (e.g., `2026-09-30.endive+`); rely on Dashboard dynamic payment methods or `allowed_payment_method_types`.
  - Mount `/api/payments/webhook` with raw body before `express.json()` and verify signatures.
  - Deduplicate via unique `idempotencyKey` / `providerSessionId`.
- **Reviews & PDFs:** Verified reviews require a `DELIVERED` order owned by the user containing that `productId`. PDF invoices (`PDFKit`) require order ownership or `STAFF`/`ADMIN` role.

# Vento — Frontend Progress Tracker (`frontend/`)

> Model tag format on completed items: `- [x] task — *(by: Tool / Model, YYYY-MM-DD)*`

## Phase 1 — Foundation & Theme 11 Shell
- [x] Initialize React + Vite app in `frontend/` (`react-router-dom`, icons) — *(by: Codex / GPT-6, 2026-12-21)*
- [x] Create `src/styles/tokens.css` from `agents/specs.md` + `ThemeContext` (Light/Dark) — *(by: Codex / GPT-6, 2026-12-21)*
- [x] Build `Navbar` (Vento chroma logo, ThemeToggle, `DemoModeBanner`), `Footer`, and base UI kit (`CopyButton`, `Toast`, `Skeleton`, `Modal`) — *(by: Codex / GPT-6, 2026-12-21)*
- [x] Connect `GET /api/health` to read `demoMode` and `paymentMode` — *(by: Codex / GPT-6, 2026-12-21)*

## Phase 2 — RBAC Auth, `/demo-credentials` & Demo OTP
- [x] `/login` (form + compact role boxes linking to `/demo-credentials`) and `/register` — *(by: Codex / GPT-6, 2026-12-21)*
- [x] `/demo-credentials` (copyable ID/Password per role + "Use on Login") — *(by: Codex / GPT-6, 2026-12-21)*
- [x] `/verify-otp` (6-digit input, timer, resend, copyable Demo OTP box) — *(by: Codex / GPT-6, 2026-12-21)*
- [x] `AuthContext` + role-based route guards — *(by: Codex / GPT-6, 2026-12-21)*

## Phase 3 — Multi-Category Catalog & Variants
- [ ] `Home` showcase + `Catalog` (URL-synced search, category, brand, price, dynamic attribute filters, sort, pagination)
- [ ] `ProductDetail` (gallery, live SKU variant picker, compare-at price, stock badges)

## Phase 4 — Cart, Coupons & Dual-Mode Checkout
- [ ] Guest cart (`localStorage`) + `CartContext` + `POST /api/cart/merge` after OTP login
- [ ] `Cart`, `Checkout` (addresses, coupon input, Stripe Sandbox / `DEMO_SIM` modal / COD), `OrderSuccess`

## Phase 5 — Orders, Wishlist, Reviews & Dashboards
- [ ] `Orders` (tracking, cancel, PDF invoice download), `Wishlist`, `Account` (addresses), verified-purchase reviews UI
- [ ] Staff views: `InventoryStaff` (low-stock alerts, stock edits) & `OrdersManage`
- [ ] Admin views: `ProductsAdmin`, `CouponsAdmin`, `UsersAdmin`, `Analytics` charts

## Phase 6 — QA & Release Polish
- [ ] Responsive + Light/Dark audit (390px, 768px, 1280px+)
- [ ] Production build check (`npm run build`) and README screenshots

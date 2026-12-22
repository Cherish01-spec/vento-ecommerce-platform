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
- [x] `Home` showcase + `Catalog` (URL-synced search, category, brand, price, dynamic attribute filters, sort, pagination) — *(by: Codex / GPT-6, 2026-12-21)*
- [x] `ProductDetail` (gallery, live SKU variant picker, compare-at price, stock badges) — *(by: Codex / GPT-6, 2026-12-21)*
- [x] Enriched `ProductDetail` (deal badge, discount %, collapsible offers/delivery/highlights/details, service trust strip, ratings & reviews), interactive star ratings & `/reviews` pages, borderless card photos — *(by: Antigravity / Gemini Hydrogen (High), 2026-12-22)*

## Phase 4 — Cart, Coupons & Dual-Mode Checkout
- [x] Guest cart (`localStorage`) + `CartContext` + `POST /api/cart/merge` after OTP login — *(by: Antigravity / Gemini Hydrogen (High), 2026-12-21)*
- [x] `Cart`, `Checkout` (addresses, coupon input, Stripe Sandbox / `DEMO_SIM` modal / COD), `OrderSuccess` — *(by: Antigravity / Gemini Hydrogen (High), 2026-12-21)*

## Phase 5 — Orders, Wishlist, Reviews & Dashboards
- [x] `Orders` (tracking, cancel, PDF invoice download), `Wishlist`, `Account` (addresses), verified-purchase reviews UI — *(by: Antigravity / Gemini Hydrogen (High), 2026-12-21)*
- [x] Staff views: `InventoryStaff` (low-stock alerts, stock edits) & `OrdersManage` — *(by: Antigravity / Gemini Hydrogen (High), 2026-12-21)*
- [x] Admin views: `ProductsAdmin`, `CouponsAdmin`, `UsersAdmin`, `Analytics` charts — *(by: Antigravity / Gemini Hydrogen (High), 2026-12-21)*

## Phase 6 — QA & Release Polish
- [x] Responsive + Light/Dark audit (390px, 768px, 1280px+) — *(by: Codex / GPT-6, 2026-12-22)*
- [x] INR display and inputs, matte black clay, split account forms, motion and loader — *(by: Codex / GPT-6, 2026-12-22)*
- [x] Flagship Home Hero carousel redesign (studio product photography, asymmetric editorial showcase, floating glass pills, animated progress segments) — *(by: Antigravity / model-not-exposed, 2026-12-22)*
- [x] Optimized WebP hero cutouts (< 101 KB), persistent GPU cross-fade stack, Theme 11 drafting grid backdrop & internal bar controls — *(by: Antigravity / model-not-exposed, 2026-12-22)*
- [x] Celebratory `OrderSuccess` (HTML5 Canvas confetti burst + SVG checkmark ring + items preview + ETA callout), dedicated `/orders/:orderNumber` `OrderDetail` live tracking page (stepper, checkpoint timeline, current location banner, Staff/Admin access & hub scan notes), and upgraded `/orders` list cards — *(by: Antigravity / model-not-exposed, 2026-12-22)*
- [x] Interactive Live Shipment Route Map on `/orders/:orderNumber` (`maplibre-gl` + free CARTO Positron/Dark Matter tiles + OSRM driving route with fallback, two-tone progress line, interactive godown popups, timeline `flyTo` sync & Route Summary Strip) — *(by: Antigravity / model-not-exposed, 2026-12-22)*
- [x] Optimistic persistent review helpful/not-helpful voting (`aria-pressed`, Light/Dark active styling, rollback + guest sign-in prompt), flat still clickable `/orders` cards, mobile-closed ProductDetail accordions, and default Light theme — *(by: Antigravity / model-not-exposed, 2026-12-22)*
- [x] Compact 2-row `< 768px` mobile Header (with Menu drawer Account & Location shortcuts + scroll-hide), swipeable mobile `ProductDetail` gallery with corner overlays, above-the-fold buying core, and fixed sticky mobile bottom purchase bar — *(by: Antigravity / model-not-exposed, 2026-12-22)*
- [x] Uncropped mobile `ProductDetail` gallery (`object-fit: contain`, external `Back`/`Wishlist`/`Share` top bar, `44×44` thumbnail strip + `3D`/`Fullscreen` strip) and static equal-width Service & Trust Badges CSS grid across all viewports — *(by: Antigravity / model-not-exposed, 2026-12-22)*
- [ ] Production build check (`npm run build`) and README screenshots

- [x] Split non-Home routes and heavy viewers, optimize responsive WebP delivery, and enable public catalogue compression — *(by: Codex / GPT-6, 2026-12-22)*
- [x] Mobile Lighthouse on production preview (Home, direct bags collection, Catalog) — Performance 100/100/99, Accessibility 100, Best Practices 100, SEO 100, CLS 0 — *(by: Codex / GPT-6, 2026-12-22)*
- [x] Reproduce the furniture Lighthouse report, compress Vite responses, load vendor maps on demand, narrow initial icons and CSS, and verify responsive carousel images — *(by: Codex / GPT-6, 2026-12-22)*

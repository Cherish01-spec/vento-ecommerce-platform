<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="frontend/src/assets/vento-logo-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="frontend/src/assets/vento-logo-light.svg" />
  <img alt="Vento" src="frontend/src/assets/vento-logo-light.svg" width="84" />
</picture>

# Vento — Full-Stack 3D E-Commerce Platform

**Single-brand, multi-category MERN storefront featuring an interactive 3D `.glb` product studio, Light & Dark Theme 11 UI, RBAC + OTP authentication, dual-mode Stripe Sandbox / Demo checkout, PDFKit invoices, and a live MapLibre shipment route tracker.**

[![Live Storefront](https://img.shields.io/badge/Live_Storefront-Vercel-087968?style=for-the-badge&logo=vercel&logoColor=white)](https://vento-ecommerce-platform-eifc.vercel.app)
[![Live API](https://img.shields.io/badge/Live_API-Express_5-24d6b2?style=for-the-badge&logo=express&logoColor=05050A)](https://vento-ecommerce-platform.vercel.app/api/health)
[![Portfolio](https://img.shields.io/badge/Portfolio-cherishkumarsatpathy.me-fc459b?style=for-the-badge)](https://cherishkumarsatpathy.me)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](LICENSE)

<br />

[Explore Live Storefront](https://vento-ecommerce-platform-eifc.vercel.app) · [API Health](https://vento-ecommerce-platform.vercel.app/api/health) · [Demo Accounts](#live-demo--sandbox-accounts) · [Creator Portfolio](https://cherishkumarsatpathy.me)

<br />

<img src="frontend/src/assets/screenshots/home-light.png" alt="Vento Storefront Hero in Light Theme" width="100%" />

</div>

---

## Live Demo & Sandbox Accounts

Try the complete storefront immediately on **[vento-ecommerce-platform-eifc.vercel.app](https://vento-ecommerce-platform-eifc.vercel.app)**:

- **One-Click Role Autofill:** Visit [`/login`](https://vento-ecommerce-platform-eifc.vercel.app/login) and click **Customer**, **Staff**, or **Admin** to autofill credentials directly into the form.
- **Demo OTP Verification:** When `DEMO_MODE=true`, `/verify-otp` displays a copyable 6-digit OTP so anyone can test authenticated flows safely without email setup.

| Role | Email / ID | Password | Workspace Redirect |
| :--- | :--- | :--- | :--- |
| `CUSTOMER` | `customer@vento.demo` | `VentoCust@2026` | `/` |
| `STAFF` | `staff@vento.demo` | `VentoStaff@2026` | `/dashboard/inventory` |
| `ADMIN` | `admin@vento.demo` | `VentoAdmin@2026` | `/dashboard/analytics` |

---

## Visual Tour

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>Multi-Category Catalog &amp; Filters (Dark Mode)</strong><br /><br />
      <img src="frontend/src/assets/screenshots/catalog-dark.png" alt="Vento Catalog with department, brand, stock, price, and attribute filters in Dark mode" width="100%" />
    </td>
    <td width="50%" valign="top">
      <strong>Product Detail, Variants &amp; Benefits</strong><br /><br />
      <img src="frontend/src/assets/screenshots/product-detail-dark.png" alt="Product detail page with interactive thumbnails, 3D modal launcher, colour swatches, and coupons" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>Split 3D Login &amp; One-Click Role Autofill</strong><br /><br />
      <img src="frontend/src/assets/screenshots/login-autofill.png" alt="Split login screen with 3D showcase and one-click Customer, Staff, and Admin autofill buttons" width="100%" />
    </td>
    <td width="50%" valign="top">
      <strong>Orders History &amp; Instant Actions</strong><br /><br />
      <img src="frontend/src/assets/screenshots/orders-history.png" alt="Order history showing order numbers, status pills, transit hub summary, and invoice PDF actions" width="100%" />
    </td>
  </tr>
</table>

<br />

<table>
  <tr>
    <td width="64%" valign="top">
      <strong>Live Godown-to-Destination Shipment Route Map</strong><br />
      <sub>Powered by MapLibre GL, CARTO Light/Dark basemaps, and OSRM road geometry across Indian fulfillment hubs.</sub><br /><br />
      <img src="frontend/src/assets/screenshots/order-route-map.png" alt="Interactive MapLibre shipment route map tracking transit hubs from Bengaluru fulfillment godown to destination" width="100%" />
    </td>
    <td width="36%" valign="top" align="center">
      <strong>Mobile-First Above-the-Fold UX</strong><br />
      <sub>Uncropped swipe gallery, thumbnail strip, and sticky purchase bar (390×844).</sub><br /><br />
      <img src="frontend/src/assets/screenshots/mobile-product.png" alt="Mobile ProductDetail view showing compact header, uncropped swipe gallery, swatches, and sticky bottom Add to Cart and Buy Now bar" width="250" />
    </td>
  </tr>
</table>

---

## Key Capabilities

- **3D Studio & Rich Catalog:** Interactive `.glb` 3D viewer (`@google/model-viewer`) with live colour finish sync, desktop hover-zoom lens + fullscreen inspection, uncropped horizontal swipe mobile gallery with thumbnail strip, URL-synced search/attribute/price filters, and real-time PIN code delivery estimates.
- **RBAC + Hashed OTP Auth:** `CUSTOMER`, `STAFF`, and `ADMIN` roles guarded by `httpOnly` JWT session cookies (`sameSite: 'none'; secure: true` in production) and SHA-256 peppered 6-digit OTP verification.
- **Atomic Inventory & Dual Checkout:** Server-calculated integer-paise (`*Cents`) pricing, atomic stock holds (`stockQty - reservedQty >= qty`) inside MongoDB Atlas transactions, guest `localStorage` cart merge on login, coupon validation (`WELCOME10`, `SAVE500`), Stripe Sandbox webhook settlement, Demo Simulator (*Success / Decline / Pending*), and Cash on Delivery.
- **Post-Purchase Experience:** Celebratory Canvas confetti confirmation screen, reverse-chronological tracking timeline, interactive MapLibre route visualization across regional godowns, PDFKit invoice downloads, wishlist, and verified-buyer star reviews with persistent helpfulness voting.
- **Role-Protected Dashboards:** Staff workspace (`/dashboard/inventory`, `/dashboard/orders`) for low-stock alerts, stock adjustments, and transit hub updates; Admin suite (`/dashboard/analytics`, `/dashboard/products`, `/dashboard/coupons`, `/dashboard/users`) for full CRUD and sales charts.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, React Router 7, Lucide React, `@google/model-viewer`, MapLibre GL, Custom CSS Tokens (Light & Dark Theme 11) |
| **Backend** | Node.js 22 (ESM), Express 5, Mongoose 9, Zod 4, JWT (`httpOnly` cookies), bcryptjs, PDFKit, Stripe SDK, Express Rate Limit, Helmet |
| **Database** | MongoDB Atlas (replica-set transactions for multi-SKU reservations & order commits) |
| **Maps & Routing** | MapLibre GL JS + CARTO Positron / Dark Matter basemaps + OSRM driving geometry + OpenStreetMap Nominatim (zero API keys) |
| **Deployment** | Vercel (Static Vite SPA frontend + Zero-config Express serverless backend) |

---

## Repository Structure

```text
vento/
├── frontend/                  # React + Vite storefront, 3D viewer, MapLibre route map, dashboards
│   ├── src/
│   │   ├── assets/            # Brand SVGs, hero WebPs, .glb 3D models, studio & README visuals
│   │   ├── auth/              # Login/Register, one-click role autofill, Demo OTP, Account CRUD
│   │   ├── catalog/           # Home carousel, Catalog filters, Gallery, ModelStage, Reviews
│   │   ├── commerce/          # Cart, Checkout, DemoPaymentModal, Orders, OrderDetail, Wishlist
│   │   ├── components/        # Shell navbar/footer, MapLibre route components, shared UI
│   │   ├── dashboard/         # Staff inventory/orders & Admin products/coupons/users/analytics
│   │   └── styles/            # Theme 11 Light/Dark tokens and component stylesheets
│   ├── .env.example
│   └── vercel.json            # SPA catch-all rewrite for direct client route navigation
├── backend/                   # Express 5 API, Mongoose models, seed scripts, Vercel Express app
│   ├── src/
│   │   ├── config/            # Zod env validation, cached Mongoose connection, Stripe adapter
│   │   ├── controllers/       # Auth, catalog, commerce, orders, staff, admin, health
│   │   ├── jobs/              # Reservation cleanup (interval locally, lazy in serverless)
│   │   ├── middleware/        # JWT auth, optionalAuth, requireRole, Zod validator, error handler
│   │   ├── models/            # Mongoose schemas (User, Product, Variant, Order, Review, etc.)
│   │   ├── routes/            # Versioned /api routers
│   │   ├── seed/              # Idempotent catalog, demo accounts, reviews, and coupons seeder
│   │   └── services/          # Pricing, stock transactions, route network, PDFKit invoices
│   ├── .env.example
│   └── vercel.json
└── LICENSE                    # MIT License
```

---

## Local Development

### 1. Prerequisites
- **Node.js `>= 22.12`**
- **MongoDB Atlas** cluster URI (replica set enabled for multi-item checkout transactions)

### 2. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
# Edit backend/.env with MONGODB_URI, JWT_SECRET (>= 32 chars), and OTP_PEPPER (>= 32 chars, distinct)
npm run seed
npm run dev
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Locally, Vite proxies `/api` requests directly to `http://localhost:5000`.

---

## Environment Variables

### Backend (`backend/.env.example`)
| Variable | Required | Description |
| :--- | :--- | :--- |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string |
| `JWT_SECRET` | Yes | Random secret (`>= 32` chars) for session JWTs |
| `OTP_PEPPER` | Yes | Random secret (`>= 32` chars, distinct from `JWT_SECRET`) for OTP hashing |
| `NODE_ENV` | Yes | `development` locally; `production` on Vercel (enables cross-site `SameSite=None` cookies) |
| `CLIENT_URL` | Yes | Primary frontend origin (e.g. `http://localhost:5173` or live Vercel frontend URL) |
| `CORS_ORIGIN` | Optional | Comma-separated allowed origins (defaults to `CLIENT_URL`) |
| `DEMO_MODE` | Yes | Set `true` to enable `/api/demo/credentials`, demo OTP display, and Demo Simulator |
| `STRIPE_SECRET_KEY` | Optional | Stripe Sandbox `sk_test_...` key (leave blank for Demo Simulator + COD) |
| `STRIPE_WEBHOOK_SECRET` | Optional | Stripe `whsec_...` signing secret (required if `STRIPE_SECRET_KEY` is set) |

### Frontend (`frontend/.env.example`)
| Variable | Required | Description |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Production | Deployed backend URL (`https://vento-ecommerce-platform.vercel.app`); leave unset locally |

---

## Author

Built and designed by **Cherish Kumar Satpathy**

- Portfolio: **[cherishkumarsatpathy.me](https://cherishkumarsatpathy.me)**
- GitHub: **[@Cherish01-spec](https://github.com/Cherish01-spec)**
- Live Storefront: **[vento-ecommerce-platform-eifc.vercel.app](https://vento-ecommerce-platform-eifc.vercel.app)**

---

## License

MIT — see [LICENSE](LICENSE).

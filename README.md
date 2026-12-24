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
├── docs/
│   └── schema.md              # MongoDB collections, relationships, examples and audit findings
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
│   ├── database/
│   │   ├── shema.js           # Manual MongoDB index checks and creation
│   │   └── validators.json    # Native validation rules keyed by collection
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

For a fresh Atlas cluster, follow [Database architecture and maintenance](#database-architecture-and-maintenance) after configuring the environment and before seeding.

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

## Database architecture and maintenance

Vento uses a MongoDB replica set for checkout and inventory transactions. The [Mongoose models](backend/src/models/) and [shared field definitions](backend/src/models/fields.js) define what the application writes. The database tools run separately from the API.

| Resource | When to use it |
| --- | --- |
| [MongoDB schema](docs/schema.md) | Explore the relationship diagram, field definitions, indexes, sample documents and seed exceptions. |
| [Index checker](backend/database/shema.js) | Compare database indexes with the installed models and create missing indexes on request. |
| [Native validators](backend/database/validators.json) | Inspect or apply a collection's BSON rules in Atlas, Compass or `mongosh`. |

### Set up Atlas and verify indexes

Run the following commands from `backend/` after installing dependencies with `npm ci` or completing the installation step above. Use [`.env.example`](backend/.env.example) to configure your private environment. Confirm the database name in `MONGODB_URI`, Atlas network access and account permissions. Keep credentials out of commands, logs and source control.

```sh
node database/shema.js --check
```

The default command and `--check` are read-only. The checker disables Mongoose's automatic collection and index creation for its own process. A fresh cluster will report missing indexes and exit with code 1.

After reviewing the target and missing indexes, use an account with index creation privileges to apply and verify them.

```sh
node database/shema.js --apply
node database/shema.js --check
```

Expect **43 indexes across 13 collections**. MongoDB creates 13 built-in `_id` indexes. The other 30 come from Mongoose. The `created` column counts explicit builds only. The checker leaves extra indexes intact, reports incompatible definitions with a nonzero exit code, and never drops indexes, changes validators or seeds data. The existing `npm run indexes` runs a separate creation-only utility.

Before a build, check for duplicates on unique keys and review key order, text weights, sparse and partial filters, and expiry settings. Schedule builds outside peak traffic. Enabling the OTP expiry index lets MongoDB delete expired challenges. **Never add a TTL index to stock reservations.** The cleanup worker must release inventory and reverse coupon usage first.

### Inspect and apply validators

Test on staging first. Save the existing validator, level and action for rollback. Applying `collMod` replaces a collection's current rule. It leaves existing records in place, so check for incompatible documents before enforcing rejection.

**Compass and Atlas** — Open the collection's validation settings and paste only that collection's object from [validators.json](backend/database/validators.json), including its outer `$jsonSchema` key. Start with strict validation and the warning action. Restrict access to validation logs because they may contain document details.

**mongosh** — Start an authenticated shell from `backend/`. Confirm the intended database with `db.getName()`. This example inspects the current rule and counts incompatible variants without printing product records.

```js
const rules = JSON.parse(require('fs').readFileSync('database/validators.json', 'utf8'))
const name = 'product_variants'
const previous = db.getCollectionInfos({ name })[0].options
printjson(previous)
db.getCollection(name).countDocuments({ $nor: [rules[name]] })
```

With `collMod` permission, apply one collection at a time.

```js
db.runCommand({
  collMod: name,
  validator: rules[name],
  validationLevel: 'strict',
  validationAction: 'warn'
})
```

Inspect the saved rule with `db.getCollectionInfos({ name })[0].options`. After checking historical records and testing writes, repeat with `validationAction: 'error'` to reject invalid writes. For rollback, restore the saved validator and settings. Use `{}` if the collection previously had no validator.

#### What the validators enforce

The native rules check stored BSON and reject unknown fields that Mongoose strict mode may discard on input. They use the BSON `number` alias with `multipleOf: 1` and bounds for integer fields. MongoDB measures string length in code points, while JavaScript counts UTF-16 code units.

Historical currency formats remain readable. Document validation alone cannot distinguish a legacy record from a new one, compare snapshots across updates, validate category ancestry or references, derive SKU keys, compare stock fields or verify transaction totals. Keep those checks in application code. Mongoose also handles setters, defaults, projections, timestamps and hooks. Indexes enforce uniqueness, and the API enforces authorization.

### Database change checklist

**Keep claimed coupon codes stable.** Renaming a code can prevent cancellation from releasing stock. Review the [audit findings](docs/schema.md#audit-findings-and-seed-exceptions) before changing existing data.

- [ ] Trace model changes through shared fields, hooks, controllers, services, seeds and jobs.
- [ ] Update the [schema reference](docs/schema.md), including the diagram, field paths, defaults, constraints, examples and index purposes.
- [ ] Align native rules with stored BSON, including nested arrays, maps, metadata, conditional fields and legacy records.
- [ ] Parse the JSON and test valid and invalid documents. Exercise application writes and demo seeding on a disposable replica set.
- [ ] Check indexes before and after additive changes. Review new index types, compound text keys and conflicts before planning a migration.
- [ ] Verify startup, OTP expiry, reservation release, payment replay and vote changes before rollout.

---

## Author

Built and designed by **Cherish Kumar Satpathy**

- Portfolio: **[cherishkumarsatpathy.me](https://cherishkumarsatpathy.me)**
- GitHub: **[@Cherish01-spec](https://github.com/Cherish01-spec)**
- Live Storefront: **[vento-ecommerce-platform-eifc.vercel.app](https://vento-ecommerce-platform-eifc.vercel.app)**

---

## License

MIT — see [LICENSE](LICENSE).

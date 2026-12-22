# Vento — Multi-Category 3D Storefront (MERN + Vercel)

Vento is a single-brand, multi-category e-commerce web application featuring an interactive **3D studio viewer** (`@google/model-viewer`), **Theme 11 (Light & Dark)** UI, **RBAC + OTP authentication**, dual-mode **Stripe Sandbox / Zero-Key Demo Simulator + COD checkout**, **PDFKit invoices**, and a **live godown-to-destination shipment route map** built on MapLibre GL, CARTO basemaps, and OSRM.

## Highlights

- **Storefront & 3D Studio:** Category/attribute filtering, URL-synced search, swipeable mobile gallery + hover zoom desktop inspection, interactive `.glb` 3D product models, and PIN-code delivery estimates.
- **Auth & RBAC (`CUSTOMER`, `STAFF`, `ADMIN`):** Password + 6-digit OTP verification (with hashed OTP storage and demo OTP banner when `DEMO_MODE=true`), one-click role autofill on `/login`, and role-protected dashboards. See [agents/credentials.md](agents/credentials.md) for sandbox login accounts.
- **Cart, Stock Reservations & Dual-Mode Checkout:** Atomic stock reservation (`stockQty - reservedQty`), automatic guest-to-DB cart merge on login, coupon validation, saved addresses, Stripe Sandbox webhook settlement, Demo Simulator (`Success / Decline / Pending`), and Cash on Delivery.
- **Post-Purchase & Tracking:** Order confirmation with confetti animation, `/orders/:orderNumber` multi-step progress stepper, interactive MapLibre shipment route map across regional hubs, verified-buyer star reviews with persistent helpfulness voting, wishlist, and PDF invoice downloads.
- **Staff & Admin Dashboards:** Low-stock inventory management, order status & transit hub updates, product/category/variant CRUD, coupon CRUD, user role management, and sales analytics.

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Frontend | React 19, Vite 8, React Router 7, Lucide Icons, `@google/model-viewer`, MapLibre GL |
| Backend | Node.js (ESM), Express 5, Mongoose 9, Zod 4, JWT (`httpOnly` cookies), PDFKit, Stripe SDK |
| Database | MongoDB Atlas (replica-set transactions for multi-item stock commits) |
| Hosting | Vercel (separate static SPA frontend + Serverless Express backend) |

## Repository Layout

```text
vento/
├── frontend/          # React + Vite storefront, 3D viewer, MapLibre route map, dashboards
├── backend/           # Express 5 API, Mongoose models, seed scripts, Vercel Express app (`src/app.js`)
├── agents/            # Project specs, credentials, architecture rules, and handoff log
├── .gitignore
├── LICENSE            # MIT License
└── README.md
```

## Local Development

### 1. Prerequisites
- Node.js `>= 22.12`
- A MongoDB Atlas cluster URI (replica set required for multi-document checkout transactions)

### 2. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
# Edit backend/.env with MONGODB_URI, JWT_SECRET (>=32 chars), and OTP_PEPPER (>=32 chars, different from JWT_SECRET)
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

## Environment Variables

### Backend (`backend/.env.example`)
| Variable | Required | Description |
| :--- | :--- | :--- |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string |
| `JWT_SECRET` | Yes | Random secret (`>= 32` chars) for session JWTs |
| `OTP_PEPPER` | Yes | Random secret (`>= 32` chars, distinct from `JWT_SECRET`) for OTP hashing |
| `CLIENT_URL` | Yes | Primary frontend URL (e.g. `http://localhost:5173` or `https://your-app.vercel.app`) |
| `CORS_ORIGIN` | Optional | Comma-separated list of allowed frontend origins (defaults to `CLIENT_URL`) |
| `DEMO_MODE` | Yes | Set `true` to enable `/api/demo/credentials`, demo OTP display, and Demo Simulator |
| `STRIPE_SECRET_KEY` | Optional | Stripe Sandbox `sk_test_...` key (leave blank to use Demo Simulator + COD) |
| `STRIPE_WEBHOOK_SECRET` | Optional | Stripe `whsec_...` signing secret (required if `STRIPE_SECRET_KEY` is set) |

### Frontend (`frontend/.env.example`)
| Variable | Required | Description |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Production | Deployed backend origin (e.g. `https://your-api.vercel.app`); leave unset locally |

## Deploying Live to Vercel

1. **MongoDB Atlas:** Allow Network Access (`0.0.0.0/0`) for serverless Vercel IPs, copy the connection string, and run `npm run seed` from `backend/` once against your live database.
2. **Deploy Backend:** Import the repo on Vercel with Root Directory set to `backend`. Add the backend environment variables (`NODE_ENV=production`, `DEMO_MODE=true`, `MONGODB_URI`, `JWT_SECRET`, `OTP_PEPPER`, plus a temporary `CLIENT_URL` / `CORS_ORIGIN`). Deploy and copy the resulting backend URL.
3. **Deploy Frontend:** Import the repo as a second Vercel project with Root Directory set to `frontend`, Framework Preset `Vite`, and add `VITE_API_BASE_URL=<your-backend-vercel-url>`. Deploy and copy your frontend URL.
4. **Finalize CORS:** Set `CLIENT_URL` and `CORS_ORIGIN` on the backend Vercel project to your live frontend URL and redeploy the backend so cross-origin `httpOnly` auth cookies work cleanly.

## License

MIT — see [LICENSE](LICENSE).

# Vento — Demo Login Credentials (RBAC)

> Seeded sandbox accounts active only when `DEMO_MODE=true`. Do not reuse these passwords in real environments.

| Role | Email / ID | Password | Default Redirect | Permissions Summary |
| :--- | :--- | :--- | :--- | :--- |
| `CUSTOMER` | `customer@vento.demo` | `VentoCust@2026` | `/` | Browse, cart, checkout (Stripe/Demo/COD), orders, PDF invoices, wishlist, verified reviews |
| `STAFF` | `staff@vento.demo` | `VentoStaff@2026` | `/dashboard/inventory` | Customer rights + stock adjustments, low-stock alerts, order fulfillment statuses, product copy/images |
| `ADMIN` | `admin@vento.demo` | `VentoAdmin@2026` | `/dashboard/analytics` | Full access: product/category CRUD, coupons, sales analytics, user role management |

## Demo OTP Behavior
- `DEMO_MODE=true`: valid login creates a hashed `OtpSession` (TTL ~5 min) and returns `demoOtp` so `/verify-otp` displays a copyable 6-digit code with a **Copy OTP** button.
- `DEMO_MODE=false`: `/api/demo/credentials` returns `404`, `demoOtp` is omitted, and `/api/checkout/demo-confirm` is disabled.

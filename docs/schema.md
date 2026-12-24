# Vento MongoDB schema

Use this reference with the [maintenance guide](../README.md#database-architecture-and-maintenance), [native validators](../backend/database/validators.json) and [index checker](../backend/database/shema.js). The executable definitions live in [src/models](../backend/src/models/). This inventory describes the code and its write paths. It does not assert the state of any deployed database.

## Collections

Growth estimates describe cardinality and retention, without assuming traffic volumes.

| MongoDB collection | Mongoose model | Purpose | Expected growth |
| --- | --- | --- | --- |
| [`users`](#users) | [`User`](../backend/src/models/User.js) | Authentication and current permissions | One per identity, grows with sign-ups and fixtures |
| [`otp_sessions`](#otp_sessions) | [`OtpSession`](../backend/src/models/OtpSession.js) | Single-use sign-in challenges | Bursty, bounded by expiry and successful consumption |
| [`categories`](#categories) | [`Category`](../backend/src/models/Category.js) | Department hierarchy and filter templates | Small, changes with merchandising |
| [`products`](#products) | [`Product`](../backend/src/models/Product.js) | Product copy, merchandising and rating summary | One per design, moderate growth |
| [`product_variants`](#product_variants) | [`ProductVariant`](../backend/src/models/ProductVariant.js) | Purchasable SKUs, media and inventory | Multiple per product, frequent stock writes |
| [`carts`](#carts) | [`Cart`](../backend/src/models/Cart.js) | Authenticated basket and guest merge history | At most one per user. Merge history can grow |
| [`wishlists`](#wishlists) | [`Wishlist`](../backend/src/models/Wishlist.js) | Saved product membership | At most one per user, variable array length |
| [`addresses`](#addresses) | [`Address`](../backend/src/models/Address.js) | Editable shipping destinations | Several per user |
| [`coupons`](#coupons) | [`Coupon`](../backend/src/models/Coupon.js) | Discount policy and claim counters | Small campaign set, counters change on checkout |
| [`stock_reservations`](#stock_reservations) | [`StockReservation`](../backend/src/models/StockReservation.js) | Inventory hold and final disposition | One per normal checkout, terminal records retained |
| [`orders`](#orders) | [`Order`](../backend/src/models/Order.js) | Order history, purchase snapshots and shipment | One per checkout, events grow through delivery |
| [`payments`](#payments) | [`Payment`](../backend/src/models/Payment.js) | Checkout deduplication, settlement and refunds | One per normal checkout, updated on settlement |
| [`reviews`](#reviews) | [`Review`](../backend/src/models/Review.js) | Product feedback, counters and per-user votes | One review per buyer and product, votes grow within each review |

## Relationships

Lowercase plural names identify the 13 collections. Uppercase nodes represent embedded structures. Solid edges show containment and dashed edges show references or copied values. Cardinality describes normal application writes. Fixtures and legacy exceptions are listed below.

```mermaid
erDiagram
  users ||..o{ otp_sessions : userId
  users ||..o| carts : userId
  users ||..o| wishlists : userId
  users ||..o{ addresses : userId
  users ||..o{ orders : userId
  users ||..o{ stock_reservations : userId
  users ||..o{ payments : userId
  users ||..o{ reviews : author
  users ||..o{ VOTE : voter
  categories |o..o{ categories : parentId
  categories ||--o{ TEMPLATE : attributeTemplates
  categories ||..o{ products : categoryId
  products ||--o{ HIGHLIGHT : highlights
  products ||--o| DETAILS : details
  products ||..o{ product_variants : productId
  products }o..o{ wishlists : productIds
  products ||..o{ reviews : productId
  carts ||--o{ CART_LINE : items
  product_variants ||..o{ CART_LINE : variantId
  orders ||..o| stock_reservations : checkoutId
  stock_reservations ||--|{ HOLD_LINE : items
  product_variants ||..o{ HOLD_LINE : variantId
  orders ||..o| payments : orderId
  orders ||..o{ reviews : orderId
  coupons |o..o{ orders : couponCode
  orders ||--|{ ITEM_SNAPSHOT : immutable_items
  products ||..o{ ITEM_SNAPSHOT : productId
  product_variants ||..o{ ITEM_SNAPSHOT : variantId
  orders ||--|| ADDRESS_SNAPSHOT : immutable_shipping
  addresses |o..o{ ADDRESS_SNAPSHOT : copied_by_value
  orders ||--o| TRACKING : tracking
  TRACKING ||--o{ SCAN : events
  TRACKING ||--o| ROUTE : route
  ROUTE ||--o| ORIGIN : origin
  ROUTE ||--o{ STOP : stops
  ROUTE ||--o| DESTINATION : destination
  ROUTE ||--o| POSITION : currentPosition
  reviews ||--o{ VOTE : votes
```

Each order can contain many products and a product can occur in many orders through item snapshots. Users and products also have many-to-many relationships through wishlists and reviews. References are ObjectIds except for the coupon code and copied address. MongoDB does not enforce foreign keys or cascading deletes.

## Core invariants and enforcement

- **Money.** New `*Cents` values store safe integers in INR paise, 100 per rupee. [Pricing](../backend/src/services/pricing.js) floors percentage discounts and tax, caps discounts at the subtotal and configured maximum, and computes `totalCents = subtotalCents - discountCents + shippingCents + taxCents`. [Legacy conversion](../backend/src/services/rupees.js) multiplies untagged catalog cents and historical USD cents by 85 once for INR presentation. New SKUs and coupons default to `inr` only on creation. Orders and payments keep their original immutable currency for settlement. Existing `usd` is readable.
- **Inventory.** [Stock operations](../backend/src/services/stockService.js) require a replica-set transaction with snapshot reads and majority writes. Reserve active SKUs in ID order with a conditional increment only when `stockQty - reservedQty >= quantity`. A successful unexpired HELD → COMMITTED transition decrements both counts. HELD → RELEASED decrements reserved only. Cancelling a committed order restores stock once. The worker settles expired holds and retries pending refunds. It runs every minute on long-lived servers and opportunistically on Vercel with a 30-second per-instance throttle. Only OTP expiry uses TTL deletion.
- **Checkout.** [Checkout](../backend/src/services/checkoutService.js) reprices the cart, checks address ownership, claims the coupon and writes the hold, order and payment transactionally. Cart clearing compares `cartVersion` to `carts.__v`. Cancellation reverses the coupon claim. Snapshot immutability is an application rule. Only currency sets Mongoose `immutable` explicitly among these business fields. Images and product slugs are enriched at read time, and hold expiry is returned separately. Changing a saved address or product does not rewrite an invoice.
- **Idempotency.** [Payment processing](../backend/src/services/paymentAdapter.js) uses unique order IDs and unique user/key pairs. Reusing a key with a different request hash fails. A sparse unique session index permits many omitted IDs. Leave unset session IDs absent, since explicit null is indexed. Stripe webhooks require the signature, matching sandbox session, amount and currency. COD due becomes paid on delivery. Zero totals skip charging. Late paid cancellations move through the refund flow without reopening the order.
- **Identity.** Registration defaults off via `ALLOW_REGISTRATION`. New accounts are CUSTOMER. STAFF inherits customer access and ADMIN inherits staff access. Session checks use current role, active state, demo eligibility and authVersion. [Sign-in](../backend/src/services/otpService.js) uses bcrypt cost 10 for passwords, SHA-256 for the pending token and a peppered HMAC-SHA-256 over token and six-digit code. A challenge expires after five minutes or five failed attempts. Resend rotates hashes after 60 seconds without resetting attempts. Successful verification consumes the challenge atomically. TTL runs asynchronously. `DEMO_MODE` gates demo access, OTP echoes and simulated payment confirmation.
- **Reviews.** Normal creation requires a delivered order belonging to the author with the product in its items. Rating aggregates count verified reviews. [Voting](../backend/src/controllers/catalog.js) conditionally pushes, filters or maps one embedded vote while adjusting counters. Repeating a vote removes it. Changing direction transfers the count. A multikey index alone cannot enforce one voter per array.
- **Document validation.** Category parent changes walk the ancestry to reject missing parents and cycles. Template keys must be distinct. The SKU pre-validation hook checks stock and price relationships, validates map keys and builds `attributeKey`. The coupon hook forbids the opposite discount field. Cart saves use optimistic concurrency. Update pipelines, raw writes and some bulk operations do not run document hooks.

## Audit findings and seed exceptions

1. [Review seeding](../backend/src/seed/reviews.js) creates synthetic reviewer accounts with a disabled-login marker, baseline vote counts and verified flags. Each seeded review gets a fresh order ObjectId without a matching order. Counts can exceed the number of embedded votes. The optional delivered demo order has no payment, reservation or stored tracking. Exclude these fixtures when reconciling real purchases. Even the catalog-only seed includes reviews.
2. The review serializer recognizes legacy `voters`, but current list projections omit that path and the schema stores only `votes`. The review creation response also deletes the legacy key. Inspect old documents before enforcing the closed schema. Do not infer that legacy votes were migrated.
3. [Route synthesis](../backend/src/services/routeNetwork.js) can label a delivered historical shipment with its origin when all stops are PASSED. In the Balasore test the coordinates were correct but the label said Bengaluru. Normal delivery transitions explicitly set the destination label. Geography is embedded in orders. Warehouse definitions and delivery estimates come from code.
4. [Staff edits](../backend/src/controllers/staff.js) guard stock updates against the current reserved quantity. [Admin edits](../backend/src/controllers/admin.js) check a loaded document before saving. A concurrent reservation can invalidate that earlier check. A schema validator alone cannot close this race.
5. [Coupon seeding](../backend/src/seed/seedData.js) and the initial cart upsert disable timestamps. Do not require timestamp fields on every existing document. Serverless runtime disables automatic index creation. Index presence must be checked separately.
6. **Coupon rename can strand stock.** Admin updates allow a code change, but cancellation and expiry reverse a claim by the original `orders.couponCode`. Renaming a claimed code in a test checkout made cancellation fail with `Coupon usage invariant violated`. The transaction rolled back and the hold stayed HELD. Keep claimed codes stable. Renames also disconnect per-user counts from the old code. A future application fix could freeze claimed codes or introduce a stable coupon reference with a migration for existing orders.

## Write and read paths

| Operation | Persistent state | Derived or transient state |
| --- | --- | --- |
| Login, resend, verify and logout | User identity, challenge hashes, counter and revocation version | Raw token, six digits, signed session and role claims |
| Catalog and delivery | Products, SKU media, category templates, verified reviews and active offers | Descendant tree, matching variants, price range, text score, available quantity, stock badge, rating breakdown and delivery estimate |
| Cart and wishlist | Variant quantities, merge keys and saved product IDs | Guest storage, active SKU prices, titles and availability |
| Checkout and invoice | Order snapshots, coupon count, payment and stock reservation | Provider requests, invoice PDF and display currency conversion |
| Fulfilment | Order tracking, events, route geometry points, status and COD settlement | Full road geometry, synthesized legacy route and current product media |
| Staff and admin | Stock, product copy, user role and other model updates | Low-stock flags, joined category names, analytics and revenue series |

The checker compares **30 Mongoose index definitions** and the **13 automatic primary indexes**. The field tables contain **243 schema paths** including Mongoose metadata, plus the four inline containers `tracking.route`, `tracking.route.origin`, `tracking.route.destination` and `tracking.route.currentPosition`. Dynamic map values are described on their owning fields.

## Reading the specifications

- All root models use Mongoose strict mode, default minimization, ObjectId `_id`, version key `__v` and the derived `id` string virtual. No additional virtuals are declared. Embedded schemas disable `_id`. Array element paths use `[]`. Map entries use dynamic keys. A required child applies when its enclosing object or array element exists.
- Required describes stored shape, including the implicit root ID and non-empty order and reservation items. Defaults apply to undefined values. Optional fields may be omitted. The validator explicitly lists allowed nulls. BSON `number` covers numeric storage types. Safe integers require a multiple of 1 within JavaScript's safe range. Mongoose normally writes small integers as BSON int and other numbers as double.
- Index tables include the server-created `_id` key. Index use describes supported queries, without promising the query planner will choose an index or avoid every sort. Options are the model declarations. The samples are independent sanitized snapshots in relaxed MongoDB Extended JSON. Hash placeholders cannot authenticate. The OTP sample may already be expired.

## users

`User` · Authentication and current permissions.

`collection: users` · `strict: true` · `timestamps: true` · `optimisticConcurrency: false`

| Field path | BSON type | Required | Default | Constraints / enums / ref | Description |
| --- | --- | --- | --- | --- | --- |
| `_id` | objectId | Yes | `ObjectId()` | — | Document identity |
| `name` | string | Yes | — | trim · max length 100 | Display name |
| `email` | string | Yes | — | trim · lowercase | Normalized sign-in identity |
| `passwordHash` | string | Yes | — | select false | Password digest for sign-in accounts |
| `role` | string | Yes | `"CUSTOMER"` | `CUSTOMER`, `STAFF`, `ADMIN` | Current authorization level |
| `isActive` | bool or null | No | `true` | — | Eligible for normal use |
| `isDemo` | bool or null | No | `false` | — | Account restricted to demo mode |
| `authVersion` | number or null | No | `0` | min 0 | Session revocation counter |
| `createdAt` | date or null | No | `timestamp hook` | immutable | Insertion time when timestamping runs |
| `updatedAt` | date or null | No | `timestamp hook` | — | Most recent timestamped write |
| `__v` | number | No | `0 on insert` | version counter | Mongoose version key |

### Indexes

| Key pattern | Options | Queries and purpose |
| --- | --- | --- |
| `{"_id":1}` | Built-in, unique | Session lookup, profile and role changes |
| `{"email":1}` | `{"unique":true}` | Login, registration and account seeding by normalized email |

### Sample document

```json
{
  "_id": { "$oid": "675000000000000000000001" },
  "name": "Asha Example",
  "email": "asha@example.invalid",
  "passwordHash": "[redacted bcrypt digest]",
  "role": "CUSTOMER",
  "isActive": true,
  "isDemo": false,
  "authVersion": 0,
  "createdAt": { "$date": "2026-12-01T08:00:00Z" },
  "updatedAt": { "$date": "2026-12-10T04:01:00Z" },
  "__v": 0
}
```

## otp_sessions

`OtpSession` · Single-use sign-in challenges.

`collection: otp_sessions` · `strict: true` · `timestamps: false` · `optimisticConcurrency: false`

| Field path | BSON type | Required | Default | Constraints / enums / ref | Description |
| --- | --- | --- | --- | --- | --- |
| `_id` | objectId | Yes | `ObjectId()` | — | Document identity |
| `userId` | objectId | Yes | — | ref User | Owning account |
| `authVersion` | number | Yes | — | — | Account version at issuance |
| `pendingTokenHash` | string | Yes | — | select false | SHA-256 digest of the pending token |
| `otpHash` | string | Yes | — | select false | HMAC-SHA-256 of token and code using the server pepper |
| `attempts` | number or null | No | `0` | min 0 | Failed verifications across token rotations |
| `sentAt` | date | Yes | — | — | Last issuance and cooldown start |
| `demoMode` | bool | Yes | — | — | Issuance mode must match verification mode |
| `expiresAt` | date | Yes | — | — | Absolute validity deadline |
| `__v` | number | No | `0 on insert` | version counter | Mongoose version key |

### Indexes

| Key pattern | Options | Queries and purpose |
| --- | --- | --- |
| `{"_id":1}` | Built-in, unique | Internal challenge identity |
| `{"pendingTokenHash":1}` | `{"unique":true}` | Verify, resend and failed-delivery cleanup by token digest |
| `{"expiresAt":1}` | `{"expireAfterSeconds":0}` | TTL removes expired challenges asynchronously at the stored date |

### Sample document

```json
{
  "_id": { "$oid": "675000000000000000000002" },
  "userId": { "$oid": "675000000000000000000001" },
  "authVersion": 0,
  "pendingTokenHash": "[redacted SHA-256 digest]",
  "otpHash": "[redacted HMAC digest]",
  "sentAt": { "$date": "2026-12-10T03:45:00Z" },
  "expiresAt": { "$date": "2026-12-10T03:50:00Z" },
  "attempts": 0,
  "demoMode": false,
  "__v": 0
}
```

## categories

`Category` · Department hierarchy and filter templates.

`collection: categories` · `strict: true` · `timestamps: true` · `optimisticConcurrency: false`

| Field path | BSON type | Required | Default | Constraints / enums / ref | Description |
| --- | --- | --- | --- | --- | --- |
| `_id` | objectId | Yes | `ObjectId()` | — | Document identity |
| `name` | string | Yes | — | trim | Display name |
| `slug` | string | Yes | — | trim · lowercase · `/^[a-z0-9]+(?:-[a-z0-9]+)*$/` | Stable public URL segment |
| `parentId` | objectId or null | No | `null` | ref Category · existing, acyclic if set | Direct ancestor, null at root |
| `attributeTemplates` | array | No | `[]` | distinct keys | Filter definitions with distinct keys per category |
| `attributeTemplates[].key` | string | Yes | — | trim · lowercase · `/^(?!constructor$\|prototype$)[a-z][a-z0-9_-]{0,39}$/` | Normalized attribute name |
| `attributeTemplates[].label` | string | Yes | — | trim | Display label |
| `attributeTemplates[].values` | array or null | No | `[]` | each String · required, trim | Available filter choices |
| `createdAt` | date or null | No | `timestamp hook` | immutable | Insertion time when timestamping runs |
| `updatedAt` | date or null | No | `timestamp hook` | — | Most recent timestamped write |
| `__v` | number | No | `0 on insert` | version counter | Mongoose version key |

### Indexes

| Key pattern | Options | Queries and purpose |
| --- | --- | --- |
| `{"_id":1}` | Built-in, unique | Parent validation and admin edits |
| `{"slug":1}` | `{"unique":true}` | Unique public path and seed lookup. Public subtree expansion currently reads the tree |
| `{"parentId":1}` | Standard | Child existence before admin deletion |

### Sample document

```json
{
  "_id": { "$oid": "675000000000000000000003" },
  "slug": "audio",
  "name": "Audio",
  "parentId": { "$oid": "675000000000000000000090" },
  "attributeTemplates": [
    { "key": "color", "label": "Color", "values": ["Silver", "Black", "Blue"] }
  ],
  "createdAt": { "$date": "2026-12-01T08:00:00Z" },
  "updatedAt": { "$date": "2026-12-10T04:01:00Z" },
  "__v": 0
}
```

## products

`Product` · Product copy, merchandising and rating summary.

`collection: products` · `strict: true` · `timestamps: true` · `optimisticConcurrency: false`

| Field path | BSON type | Required | Default | Constraints / enums / ref | Description |
| --- | --- | --- | --- | --- | --- |
| `_id` | objectId | Yes | `ObjectId()` | — | Document identity |
| `title` | string | Yes | — | trim | Storefront product name |
| `slug` | string | Yes | — | trim · lowercase · `/^[a-z0-9]+(?:-[a-z0-9]+)*$/` | Stable public URL segment |
| `description` | string | Yes | — | trim | Searchable product summary |
| `brand` | string | Yes | `"Vento"` | trim | Manufacturer or house brand |
| `categoryId` | objectId | Yes | — | ref Category | Assigned category |
| `tags` | array or null | No | `[]` | each String · trim, lowercase | Search and merchandising labels |
| `highlights` | array or null | No | `[]` | — | Short specification pairs |
| `highlights[].label` | string | Yes | — | trim | Display label |
| `highlights[].value` | string | Yes | — | trim | Displayed specification |
| `details` | object or null | No | `{"features":[]}` | — | Editorial detail block |
| `details.features` | array or null | No | `[]` | each String · trim | Feature bullets |
| `details.fullDescription` | string or null | No | — | trim | Long-form copy |
| `details.careWarranty` | string or null | No | — | trim | Care and warranty text |
| `serviceBadges` | array or null | No | `["7 Days Replacement", "Cash on Delivery", "Vento Assured"]` | each String · trim | Service promises, including COD availability |
| `deliveryEstimateDays` | number | No | `4` | min 1 · max 30 · safe integer | Base transit days for delivery estimates |
| `dealBadge` | string or null | No | — | trim | Promotional label |
| `ratingAvg` | number or null | No | `0` | min 0 · max 5 | Mean verified rating rounded to two decimals |
| `ratingCount` | number | No | `0` | min 0 · safe integer | Verified reviews contributing to the mean |
| `isFeatured` | bool or null | No | `false` | — | Merchandising flag |
| `isActive` | bool or null | No | `true` | — | Eligible for normal use |
| `createdAt` | date or null | No | `timestamp hook` | immutable | Insertion time when timestamping runs |
| `updatedAt` | date or null | No | `timestamp hook` | — | Most recent timestamped write |
| `__v` | number | No | `0 on insert` | version counter | Mongoose version key |

### Indexes

| Key pattern | Options | Queries and purpose |
| --- | --- | --- |
| `{"_id":1}` | Built-in, unique | Cart joins, admin edits, verified purchase review and order media |
| `{"slug":1}` | `{"unique":true}` | Product detail and delivery by slug |
| `{"title":"text","brand":"text","description":"text"}` | `{"weights":{"title":5,"brand":2}}` | Catalog q search. Default description weight 1 |
| `{"categoryId":1,"isActive":1}` | Standard | Catalog category filtering and admin category checks |
| `{"createdAt":-1,"_id":1}` | Standard | Newest-first catalog before variant join |
| `{"isFeatured":1,"isActive":1}` | Standard | Reserved for featured and active lists. No current featured filter |

### Sample document

```json
{
  "_id": { "$oid": "675000000000000000000004" },
  "title": "Air Wireless Headphones",
  "slug": "air-wireless-headphones",
  "description": "Over-ear wireless headphones with mesh cushions and active noise cancellation.",
  "highlights": [
    { "label": "Brand", "value": "Vento" },
    { "label": "Model Name", "value": "Air Wireless Headphones" }
  ],
  "details": {
    "features": [
      "Balanced acoustic tuning engineered for clear vocals and deep low-end response.",
      "Ergonomic construction designed for comfortable extended listening sessions."
    ],
    "fullDescription": "Over-ear wireless headphones with mesh cushions and active noise cancellation. Designed under the Vento Acoustic line, Air Wireless Headphones combines dependable everyday performance with clean Vento craftsmanship.",
    "careWarranty": "1 Year Vento Official Warranty · Wipe cushions and grilles with a dry microfiber cloth."
  },
  "serviceBadges": ["7 Days Replacement", "Cash on Delivery", "Vento Assured"],
  "deliveryEstimateDays": 3,
  "dealBadge": "Hot Deal",
  "brand": "Vento",
  "categoryId": { "$oid": "675000000000000000000003" },
  "tags": ["audio", "air"],
  "ratingCount": 1,
  "ratingAvg": 5,
  "isActive": true,
  "isFeatured": false,
  "createdAt": { "$date": "2026-12-01T08:00:00Z" },
  "updatedAt": { "$date": "2026-12-10T04:01:00Z" },
  "__v": 0
}
```

## product_variants

`ProductVariant` · Purchasable SKUs, media and inventory.

`collection: product_variants` · `strict: true` · `timestamps: true` · `optimisticConcurrency: false`

| Field path | BSON type | Required | Default | Constraints / enums / ref | Description |
| --- | --- | --- | --- | --- | --- |
| `_id` | objectId | Yes | `ObjectId()` | — | Document identity |
| `currency` | string | On insert | `"inr" on new only` | `inr` | Stored amount denomination |
| `productId` | objectId | Yes | — | ref Product | Parent product |
| `sku` | string | Yes | — | trim · uppercase | Stock keeping identifier |
| `attributes` | object | Yes | `{}` | each String · required, trim, max length 80 · keys `^(?!constructor$\|prototype$)[a-z][a-z0-9_-]{0,39}$` | Option names to values |
| `attributeKey` | string | Yes | — | select false · pre-validate hook | Sorted key and lowercased value pairs encoded as JSON |
| `priceCents` | number | Yes | — | min 1 · safe integer | Selling price per unit |
| `compareAtCents` | number | No | — | min 1 · safe integer | Reference price, at least selling price when present |
| `stockQty` | number | Yes | `0` | min 0 · safe integer | Physical stock including held units |
| `reservedQty` | number | Yes | `0` | min 0 · safe integer | Units held and unavailable to other checkouts |
| `lowStockThreshold` | number | Yes | `3` | min 0 · safe integer | Low stock when available quantity is at or below this |
| `images` | array or null | No | `[]` | each String · required, trim | Ordered product image locations |
| `finishHex` | string or null | No | — | `/^#[0-9a-f]{6}$/i` | Swatch colour |
| `modelKey` | string or null | No | — | `/^[a-z0-9-]{1,100}$/` | Bundled 3D model identifier |
| `zoomImages` | array or null | No | — | each String | Optional high-resolution inspection media |
| `spinFrames` | array or null | No | — | each String | Optional ordered rotation frames |
| `isActive` | bool or null | No | `true` | — | Eligible for normal use |
| `createdAt` | date or null | No | `timestamp hook` | immutable | Insertion time when timestamping runs |
| `updatedAt` | date or null | No | `timestamp hook` | — | Most recent timestamped write |
| `__v` | number | No | `0 on insert` | version counter | Mongoose version key |

### Indexes

| Key pattern | Options | Queries and purpose |
| --- | --- | --- |
| `{"_id":1}` | Built-in, unique | Cart pricing, staff edits and guarded stock changes |
| `{"sku":1}` | `{"unique":true}` | Unique SKU, seed lookup and inventory identity |
| `{"productId":1,"attributeKey":1}` | `{"unique":true}` | One normalized attribute combination per product |
| `{"productId":1,"isActive":1,"priceCents":1}` | Standard | Public and wishlist SKU joins by product and activity. Price conversion may require a separate sort |

### Sample document

```json
{
  "_id": { "$oid": "675000000000000000000005" },
  "productId": { "$oid": "675000000000000000000004" },
  "sku": "VNT-AIR-SLV",
  "images": [
    "/media/air-wireless-headphones/silver-0.webp",
    "/media/air-wireless-headphones/silver-1.webp",
    "/media/air-wireless-headphones/silver-2.webp",
    "/media/air-wireless-headphones/silver-3.webp",
    "/media/air-wireless-headphones/silver-4.webp"
  ],
  "attributes": { "color": "Silver" },
  "priceCents": 1266500,
  "stockQty": 18,
  "compareAtCents": 1521500,
  "currency": "inr",
  "modelKey": "air-wireless-headphones",
  "finishHex": "#b9bec7",
  "zoomImages": [
    "/media/air-wireless-headphones/silver-0-hd.webp",
    "/media/air-wireless-headphones/silver-1-hd.webp",
    "/media/air-wireless-headphones/silver-2-hd.webp",
    "/media/air-wireless-headphones/silver-3-hd.webp",
    "/media/air-wireless-headphones/silver-4-hd.webp"
  ],
  "attributeKey": "[[\"color\",\"silver\"]]",
  "lowStockThreshold": 3,
  "reservedQty": 0,
  "isActive": true,
  "createdAt": { "$date": "2026-12-01T08:00:00Z" },
  "updatedAt": { "$date": "2026-12-10T04:01:00Z" },
  "__v": 0
}
```

## carts

`Cart` · Authenticated basket and guest merge history.

`collection: carts` · `strict: true` · `timestamps: true` · `optimisticConcurrency: true`

| Field path | BSON type | Required | Default | Constraints / enums / ref | Description |
| --- | --- | --- | --- | --- | --- |
| `_id` | objectId | Yes | `ObjectId()` | — | Document identity |
| `userId` | objectId | Yes | — | ref User | Owning account |
| `items` | array or null | No | `[]` | — | Variant quantities |
| `items[].variantId` | objectId | Yes | — | ref ProductVariant | Purchasable SKU reference |
| `items[].quantity` | number | Yes | — | min 1 · safe integer | Number of units |
| `mergeKeys` | array or null | No | `[]` | each String | Applied guest-cart merge identifiers |
| `createdAt` | date or null | No | `timestamp hook` | immutable | Insertion time when timestamping runs |
| `updatedAt` | date or null | No | `timestamp hook` | — | Most recent timestamped write |
| `__v` | number | No | `0 on insert` | version counter | Mongoose version key |

### Indexes

| Key pattern | Options | Queries and purpose |
| --- | --- | --- |
| `{"_id":1}` | Built-in, unique | Document saves with version checks |
| `{"userId":1}` | `{"unique":true}` | Cart reads, upserts, merge and conditional clearing at confirmation |

### Sample document

```json
{
  "_id": { "$oid": "675000000000000000000006" },
  "userId": { "$oid": "675000000000000000000001" },
  "items": [
    {
      "variantId": { "$oid": "675000000000000000000005" },
      "quantity": 1
    }
  ],
  "mergeKeys": ["example-merge-01"],
  "__v": 1,
  "createdAt": { "$date": "2026-12-01T08:00:00Z" },
  "updatedAt": { "$date": "2026-12-10T04:01:00Z" }
}
```

## wishlists

`Wishlist` · Saved product membership.

`collection: wishlists` · `strict: true` · `timestamps: true` · `optimisticConcurrency: false`

| Field path | BSON type | Required | Default | Constraints / enums / ref | Description |
| --- | --- | --- | --- | --- | --- |
| `_id` | objectId | Yes | `ObjectId()` | — | Document identity |
| `userId` | objectId | Yes | — | ref User | Owning account |
| `productIds` | array | No | `[]` | each ObjectId · required, ref Product · unique items | Distinct saved products |
| `createdAt` | date or null | No | `timestamp hook` | immutable | Insertion time when timestamping runs |
| `updatedAt` | date or null | No | `timestamp hook` | — | Most recent timestamped write |
| `__v` | number | No | `0 on insert` | version counter | Mongoose version key |

### Indexes

| Key pattern | Options | Queries and purpose |
| --- | --- | --- |
| `{"_id":1}` | Built-in, unique | Internal list identity |
| `{"userId":1}` | `{"unique":true}` | Read, add with $addToSet and remove with $pull |

### Sample document

```json
{
  "_id": { "$oid": "675000000000000000000007" },
  "userId": { "$oid": "675000000000000000000001" },
  "productIds": [
    { "$oid": "675000000000000000000004" }
  ],
  "createdAt": { "$date": "2026-12-01T08:00:00Z" },
  "updatedAt": { "$date": "2026-12-10T04:01:00Z" },
  "__v": 0
}
```

## addresses

`Address` · Editable shipping destinations.

`collection: addresses` · `strict: true` · `timestamps: true` · `optimisticConcurrency: false`

| Field path | BSON type | Required | Default | Constraints / enums / ref | Description |
| --- | --- | --- | --- | --- | --- |
| `_id` | objectId | Yes | `ObjectId()` | — | Document identity |
| `userId` | objectId | Yes | — | ref User | Owning account |
| `label` | string or null | No | — | trim | Display label |
| `recipientName` | string | Yes | — | trim | Delivery contact |
| `phone` | string | Yes | — | trim | Contact number as entered |
| `line1` | string | Yes | — | trim | Street and building |
| `line2` | string or null | No | — | trim | Additional directions or unit |
| `city` | string | Yes | — | trim | City or locality |
| `state` | string | Yes | — | trim | State or region |
| `postalCode` | string | Yes | — | trim | Postal code as text, preserving leading zeros |
| `country` | string | Yes | — | trim | Destination country |
| `isDefault` | bool or null | No | `false` | — | Preferred shipping address |
| `createdAt` | date or null | No | `timestamp hook` | immutable | Insertion time when timestamping runs |
| `updatedAt` | date or null | No | `timestamp hook` | — | Most recent timestamped write |
| `__v` | number | No | `0 on insert` | version counter | Mongoose version key |

### Indexes

| Key pattern | Options | Queries and purpose |
| --- | --- | --- |
| `{"_id":1}` | Built-in, unique | Owner-scoped checkout, updates and deletion |
| `{"userId":1,"isDefault":1}` | `{"unique":true,"partialFilterExpression":{"isDefault":true}}` | At most one true default per user. Listing all addresses does not imply this partial filter |

### Sample document

```json
{
  "_id": { "$oid": "675000000000000000000008" },
  "userId": { "$oid": "675000000000000000000001" },
  "label": "Home",
  "recipientName": "Asha Example",
  "phone": "+91 00000 00000",
  "line1": "12 Example Lane",
  "line2": "Unit 4",
  "city": "Balasore",
  "state": "Odisha",
  "postalCode": "756001",
  "country": "IN",
  "isDefault": true,
  "createdAt": { "$date": "2026-12-01T08:00:00Z" },
  "updatedAt": { "$date": "2026-12-10T04:01:00Z" },
  "__v": 0
}
```

## coupons

`Coupon` · Discount policy and claim counters.

`collection: coupons` · `strict: true` · `timestamps: true` · `optimisticConcurrency: false`

| Field path | BSON type | Required | Default | Constraints / enums / ref | Description |
| --- | --- | --- | --- | --- | --- |
| `_id` | objectId | Yes | `ObjectId()` | — | Document identity |
| `currency` | string | On insert | `"inr" on new only` | `inr` | Stored amount denomination |
| `code` | string | Yes | — | trim · uppercase | Redemption identifier |
| `type` | string | Yes | — | trim · `PERCENT`, `FIXED` | Discount calculation method |
| `percent` | number | If PERCENT | — | min 1 · max 100 · safe integer | Whole percentage for PERCENT only |
| `valueCents` | number | If FIXED | — | min 1 · safe integer | Flat amount for FIXED only |
| `minSubtotalCents` | number | Yes | `0` | min 0 · safe integer | Minimum qualifying basket value |
| `maxDiscountCents` | number | No | — | min 1 · safe integer | Optional discount ceiling |
| `maxUses` | number | No | — | min 1 · safe integer | Global usage cap |
| `usedCount` | number | Yes | `0` | min 0 · safe integer | Claims including holds, reversed on cancellation |
| `perUserLimit` | number | No | — | min 1 · safe integer | Maximum non-cancelled uses per account |
| `expiresAt` | date or null | No | — | — | Absolute validity deadline |
| `isActive` | bool or null | No | `true` | — | Eligible for normal use |
| `createdAt` | date or null | No | `timestamp hook` | immutable | Insertion time when timestamping runs |
| `updatedAt` | date or null | No | `timestamp hook` | — | Most recent timestamped write |
| `__v` | number | No | `0 on insert` | version counter | Mongoose version key |

### Indexes

| Key pattern | Options | Queries and purpose |
| --- | --- | --- |
| `{"_id":1}` | Built-in, unique | Admin edits and transactional increment |
| `{"code":1}` | `{"unique":true}` | Validate code, claim, reverse and seed |

### Sample document

```json
{
  "_id": { "$oid": "675000000000000000000009" },
  "currency": "inr",
  "code": "WELCOME10",
  "type": "PERCENT",
  "percent": 10,
  "minSubtotalCents": 0,
  "maxDiscountCents": 212500,
  "perUserLimit": 1,
  "usedCount": 1,
  "isActive": true,
  "createdAt": { "$date": "2026-12-01T08:00:00Z" },
  "updatedAt": { "$date": "2026-12-10T04:01:00Z" },
  "__v": 0
}
```

## stock_reservations

`StockReservation` · Inventory hold and final disposition.

`collection: stock_reservations` · `strict: true` · `timestamps: true` · `optimisticConcurrency: false`

| Field path | BSON type | Required | Default | Constraints / enums / ref | Description |
| --- | --- | --- | --- | --- | --- |
| `_id` | objectId | Yes | `ObjectId()` | — | Document identity |
| `checkoutId` | objectId | Yes | — | ref Order | Order identity reused as checkout reference |
| `userId` | objectId | Yes | — | ref User | Owning account |
| `items` | array | Yes | `[]` | min items 1 | Variant quantities |
| `items[].variantId` | objectId | Yes | — | ref ProductVariant | Purchasable SKU reference |
| `items[].quantity` | number | Yes | — | min 1 · safe integer | Number of units |
| `status` | string | Yes | `"HELD"` | trim · `HELD`, `COMMITTED`, `RELEASED` | Reservation lifecycle state |
| `expiresAt` | date | Yes | — | — | Last instant before commit becomes ineligible |
| `createdAt` | date or null | No | `timestamp hook` | immutable | Insertion time when timestamping runs |
| `updatedAt` | date or null | No | `timestamp hook` | — | Most recent timestamped write |
| `__v` | number | No | `0 on insert` | version counter | Mongoose version key |

### Indexes

| Key pattern | Options | Queries and purpose |
| --- | --- | --- |
| `{"_id":1}` | Built-in, unique | Internal reservation identity |
| `{"checkoutId":1}` | `{"unique":true}` | Commit, release and order expiry lookup by order ID |
| `{"status":1,"expiresAt":1}` | Standard | Sweep due HELD rows in expiry order. No TTL |

### Sample document

```json
{
  "_id": { "$oid": "675000000000000000000011" },
  "checkoutId": { "$oid": "675000000000000000000010" },
  "userId": { "$oid": "675000000000000000000001" },
  "items": [
    {
      "variantId": { "$oid": "675000000000000000000005" },
      "quantity": 1
    }
  ],
  "status": "COMMITTED",
  "expiresAt": { "$date": "2026-12-10T04:15:00Z" },
  "createdAt": { "$date": "2026-12-10T04:00:00.000Z" },
  "updatedAt": { "$date": "2026-12-10T04:01:00Z" },
  "__v": 0
}
```

## orders

`Order` · Order history, purchase snapshots and shipment.

`collection: orders` · `strict: true` · `timestamps: true` · `optimisticConcurrency: false`

| Field path | BSON type | Required | Default | Constraints / enums / ref | Description |
| --- | --- | --- | --- | --- | --- |
| `_id` | objectId | Yes | `ObjectId()` | — | Document identity |
| `orderNumber` | string | Yes | — | trim | Public order reference |
| `userId` | objectId | Yes | — | ref User | Owning account |
| `items` | array | Yes | `[]` | min items 1 | Purchased line snapshots |
| `items[].productId` | objectId | Yes | — | ref Product | Product identity at purchase |
| `items[].variantId` | objectId | Yes | — | ref ProductVariant | Purchasable SKU reference |
| `items[].sku` | string | Yes | — | trim | SKU text at purchase |
| `items[].title` | string | Yes | — | trim | Product title at purchase |
| `items[].attributes` | object or null | No | `{}` | each String | Selected options at purchase |
| `items[].quantity` | number | Yes | — | min 1 · safe integer | Number of units |
| `items[].unitPriceCents` | number | Yes | — | min 1 · safe integer | Unit price at purchase before order discount |
| `cartVersion` | number | Yes | — | min 0 · safe integer | Cart version eligible for clearing |
| `currency` | string | Yes | `"inr"` | trim · immutable · inr on create, inr or usd on existing | Stored amount denomination |
| `subtotalCents` | number | Yes | — | min 1 · safe integer | Gross line total |
| `discountCents` | number | Yes | — | min 0 · safe integer | Applied reduction |
| `shippingCents` | number | Yes | — | min 0 · safe integer | Shipping charge |
| `taxCents` | number | Yes | — | min 0 · safe integer | Tax on discounted subtotal |
| `totalCents` | number | Yes | — | min 0 · safe integer | Final amount due |
| `couponCode` | string or null | No | — | — | Applied code copied by value |
| `shippingAddressSnapshot` | object | Yes | — | — | Address copied at checkout without address ID or default flag |
| `shippingAddressSnapshot.label` | string or null | No | — | trim | Display label |
| `shippingAddressSnapshot.recipientName` | string | Yes | — | trim | Delivery contact |
| `shippingAddressSnapshot.phone` | string | Yes | — | trim | Contact number as entered |
| `shippingAddressSnapshot.line1` | string | Yes | — | trim | Street and building |
| `shippingAddressSnapshot.line2` | string or null | No | — | trim | Additional directions or unit |
| `shippingAddressSnapshot.city` | string | Yes | — | trim | City or locality |
| `shippingAddressSnapshot.state` | string | Yes | — | trim | State or region |
| `shippingAddressSnapshot.postalCode` | string | Yes | — | trim | Postal code as text, preserving leading zeros |
| `shippingAddressSnapshot.country` | string | Yes | — | trim | Destination country |
| `paymentMethod` | string | Yes | — | trim · `STRIPE`, `DEMO_SIM`, `COD` | Chosen payment provider |
| `paymentStatus` | string | Yes | — | trim · `PENDING`, `DUE`, `PAID`, `FAILED`, `EXPIRED`, `CANCELLED`, `REFUND_PENDING`, `REFUNDED` | Settlement state mirrored by payment |
| `orderStatus` | string | Yes | — | trim · `PENDING_PAYMENT`, `CONFIRMED`, `SHIPPED`, `DELIVERED`, `CANCELLED` | Fulfilment state |
| `tracking` | object or null | No | — | — | Persisted shipment, optional for historical and seed orders |
| `tracking.trackingNumber` | string or null | No | — | trim | Derived shipment identifier |
| `tracking.carrier` | string or null | No | — | trim | Carrier label selected by PIN |
| `tracking.estimatedDeliveryAt` | date or null | No | — | — | Estimated arrival time |
| `tracking.events` | array or null | No | `[]` | — | Chronological scan history |
| `tracking.events[].status` | string | Yes | — | trim | Scan code, including PLACED and OUT_FOR_DELIVERY |
| `tracking.events[].title` | string | Yes | — | trim | Timeline heading |
| `tracking.events[].description` | string or null | No | `""` | trim | Scan detail |
| `tracking.events[].location` | string | Yes | — | trim | Human-readable scan location |
| `tracking.events[].hubCode` | string or null | No | `""` | trim | Facility identifier |
| `tracking.events[].facilityType` | string | Yes | — | `ORIGIN_WAREHOUSE`, `REGIONAL_HUB`, `SORTING_GODOWN`, `LOCAL_DISPATCH`, `DESTINATION` | Facility function |
| `tracking.events[].lng` | number | Yes | — | — | Longitude in degrees |
| `tracking.events[].lat` | number | Yes | — | — | Latitude in degrees |
| `tracking.events[].timestamp` | date | Yes | — | — | Scan time |
| `tracking.route` | object | No | — | — | Route and last position |
| `tracking.route.origin` | object | No | — | — | Fulfilment facility |
| `tracking.route.origin.name` | string or null | No | — | — | Display name |
| `tracking.route.origin.hubCode` | string or null | No | — | — | Facility identifier |
| `tracking.route.origin.city` | string or null | No | — | — | City or locality |
| `tracking.route.origin.state` | string or null | No | — | — | State or region |
| `tracking.route.origin.lng` | number or null | No | — | — | Longitude in degrees |
| `tracking.route.origin.lat` | number or null | No | — | — | Latitude in degrees |
| `tracking.route.stops` | array or null | No | `[]` | — | Ordered warehouse, hub, godown, dispatch and delivery stops |
| `tracking.route.stops[].name` | string | Yes | — | trim | Display name |
| `tracking.route.stops[].hubCode` | string | Yes | — | trim | Facility identifier |
| `tracking.route.stops[].city` | string | Yes | — | trim | City or locality |
| `tracking.route.stops[].state` | string or null | No | `""` | trim | State or region |
| `tracking.route.stops[].facilityType` | string | Yes | — | `ORIGIN_WAREHOUSE`, `REGIONAL_HUB`, `SORTING_GODOWN`, `LOCAL_DISPATCH`, `DESTINATION` | Facility function |
| `tracking.route.stops[].lng` | number | Yes | — | — | Longitude in degrees |
| `tracking.route.stops[].lat` | number | Yes | — | — | Latitude in degrees |
| `tracking.route.stops[].status` | string | Yes | — | `PASSED`, `CURRENT`, `UPCOMING` | Stop traversal state |
| `tracking.route.stops[].arrivedAt` | date or null | No | — | — | Optional arrival instant |
| `tracking.route.destination` | object | No | — | — | Delivery area and coordinates |
| `tracking.route.destination.city` | string or null | No | — | — | City or locality |
| `tracking.route.destination.state` | string or null | No | — | — | State or region |
| `tracking.route.destination.postalCode` | string or null | No | — | — | Postal code as text, preserving leading zeros |
| `tracking.route.destination.lng` | number or null | No | — | — | Longitude in degrees |
| `tracking.route.destination.lat` | number or null | No | — | — | Latitude in degrees |
| `tracking.route.progress` | number or null | No | — | min 0 · max 1 | Fraction of route completed |
| `tracking.route.currentPosition` | object | No | — | — | Estimated position and display label |
| `tracking.route.currentPosition.lng` | number or null | No | — | — | Longitude in degrees |
| `tracking.route.currentPosition.lat` | number or null | No | — | — | Latitude in degrees |
| `tracking.route.currentPosition.label` | string or null | No | — | — | Display label |
| `createdAt` | date or null | No | `timestamp hook` | immutable | Insertion time when timestamping runs |
| `updatedAt` | date or null | No | `timestamp hook` | — | Most recent timestamped write |
| `__v` | number | No | `0 on insert` | version counter | Mongoose version key |

### Indexes

| Key pattern | Options | Queries and purpose |
| --- | --- | --- |
| `{"_id":1}` | Built-in, unique | Payment settlement and staff updates |
| `{"orderNumber":1}` | `{"unique":true}` | Customer detail, cancel, invoice and simulator confirmation |
| `{"userId":1,"createdAt":-1}` | Standard | Owner history by date and latest delivered purchase. Final _id tie-break can need sorting |
| `{"userId":1,"couponCode":1,"orderStatus":1}` | Standard | Coupon usage excluding cancelled orders |

### Sample document

```json
{
  "_id": { "$oid": "675000000000000000000010" },
  "userId": { "$oid": "675000000000000000000001" },
  "items": [
    {
      "variantId": { "$oid": "675000000000000000000005" },
      "quantity": 1,
      "productId": { "$oid": "675000000000000000000004" },
      "sku": "VNT-AIR-SLV",
      "title": "Air Wireless Headphones",
      "attributes": { "color": "Silver" },
      "unitPriceCents": 1266500
    }
  ],
  "cartVersion": 1,
  "currency": "inr",
  "subtotalCents": 1266500,
  "discountCents": 126650,
  "shippingCents": 0,
  "taxCents": 0,
  "totalCents": 1139850,
  "couponCode": "WELCOME10",
  "paymentMethod": "DEMO_SIM",
  "orderNumber": "VNT-00000000-0000-4000-8000-000000000101",
  "shippingAddressSnapshot": {
    "label": "Home",
    "recipientName": "Asha Example",
    "phone": "+91 00000 00000",
    "line1": "12 Example Lane",
    "line2": "Unit 4",
    "city": "Balasore",
    "state": "Odisha",
    "postalCode": "756001",
    "country": "IN"
  },
  "paymentStatus": "PAID",
  "orderStatus": "DELIVERED",
  "createdAt": { "$date": "2026-12-10T04:00:00.000Z" },
  "updatedAt": { "$date": "2026-12-13T08:00:00.000Z" },
  "tracking": {
    "trackingNumber": "VNT-TRK-000072D90C",
    "carrier": "Vento Pan-India Priority",
    "estimatedDeliveryAt": { "$date": "2026-12-15T04:00:00.000Z" },
    "events": [
      {
        "status": "PLACED",
        "title": "Order placed",
        "description": "Order verified and queued at origin fulfillment godown.",
        "location": "Vento Bengaluru Fulfillment Godown, Bengaluru",
        "hubCode": "BLR-GW-01",
        "facilityType": "ORIGIN_WAREHOUSE",
        "lng": 77.5946,
        "lat": 12.9716,
        "timestamp": { "$date": "2026-12-10T04:00:00.000Z" }
      },
      {
        "status": "CONFIRMED",
        "title": "Confirmed & packed at godown",
        "description": "Payment settled and order packed at Vento Bengaluru Fulfillment Godown.",
        "location": "Vento Bengaluru Fulfillment Godown, Bengaluru",
        "hubCode": "BLR-GW-01",
        "facilityType": "ORIGIN_WAREHOUSE",
        "lng": 77.5946,
        "lat": 12.9716,
        "timestamp": { "$date": "2026-12-10T04:20:00.000Z" }
      },
      {
        "status": "SHIPPED",
        "title": "Dispatched via Visakhapatnam Coastal Transit Hub",
        "description": "Scanned at Visakhapatnam, Andhra Pradesh (VTZ-HUB-01).",
        "location": "Visakhapatnam Coastal Transit Hub, Visakhapatnam",
        "hubCode": "VTZ-HUB-01",
        "facilityType": "REGIONAL_HUB",
        "lng": 83.2185,
        "lat": 17.6868,
        "timestamp": { "$date": "2026-12-10T12:00:00.000Z" }
      },
      {
        "status": "SHIPPED",
        "title": "Arrived at Bhubaneswar Odisha Regional Godown",
        "description": "Scanned at Bhubaneswar, Odisha (BBI-GDN-01).",
        "location": "Bhubaneswar Odisha Regional Godown, Bhubaneswar",
        "hubCode": "BBI-GDN-01",
        "facilityType": "SORTING_GODOWN",
        "lng": 85.8245,
        "lat": 20.2961,
        "timestamp": { "$date": "2026-12-10T16:00:00.000Z" }
      },
      {
        "status": "SHIPPED",
        "title": "Arrived at Balasore Local Dispatch Hub",
        "description": "Scanned at Balasore, Odisha (BLS-DSP-01).",
        "location": "Balasore Local Dispatch Hub, Balasore",
        "hubCode": "BLS-DSP-01",
        "facilityType": "LOCAL_DISPATCH",
        "lng": 86.9335,
        "lat": 21.4942,
        "timestamp": { "$date": "2026-12-10T20:00:00.000Z" }
      },
      {
        "status": "DELIVERED",
        "title": "Delivered",
        "description": "Delivered to Asha Example in Balasore.",
        "location": "12 Example Lane, Balasore, 756001",
        "hubCode": "DEST-756001",
        "facilityType": "DESTINATION",
        "lng": 86.9335,
        "lat": 21.4942,
        "timestamp": { "$date": "2026-12-13T08:00:00.000Z" }
      }
    ],
    "route": {
      "origin": {
        "name": "Vento Bengaluru Fulfillment Godown",
        "hubCode": "BLR-GW-01",
        "city": "Bengaluru",
        "state": "Karnataka",
        "lng": 77.5946,
        "lat": 12.9716
      },
      "stops": [
        {
          "name": "Vento Bengaluru Fulfillment Godown",
          "hubCode": "BLR-GW-01",
          "city": "Bengaluru",
          "state": "Karnataka",
          "facilityType": "ORIGIN_WAREHOUSE",
          "lng": 77.5946,
          "lat": 12.9716,
          "status": "PASSED",
          "arrivedAt": { "$date": "2026-12-10T04:00:00.000Z" }
        },
        {
          "name": "Visakhapatnam Coastal Transit Hub",
          "hubCode": "VTZ-HUB-01",
          "city": "Visakhapatnam",
          "state": "Andhra Pradesh",
          "facilityType": "REGIONAL_HUB",
          "lng": 83.2185,
          "lat": 17.6868,
          "status": "PASSED",
          "arrivedAt": { "$date": "2026-12-10T12:00:00.000Z" }
        },
        {
          "name": "Bhubaneswar Odisha Regional Godown",
          "hubCode": "BBI-GDN-01",
          "city": "Bhubaneswar",
          "state": "Odisha",
          "facilityType": "SORTING_GODOWN",
          "lng": 85.8245,
          "lat": 20.2961,
          "status": "PASSED",
          "arrivedAt": { "$date": "2026-12-10T16:00:00.000Z" }
        },
        {
          "name": "Balasore Local Dispatch Hub",
          "hubCode": "BLS-DSP-01",
          "city": "Balasore",
          "state": "Odisha",
          "facilityType": "LOCAL_DISPATCH",
          "lng": 86.9335,
          "lat": 21.4942,
          "status": "PASSED",
          "arrivedAt": { "$date": "2026-12-10T20:00:00.000Z" }
        },
        {
          "name": "Customer Delivery Address",
          "hubCode": "DEST-756001",
          "city": "Balasore",
          "state": "Odisha",
          "facilityType": "DESTINATION",
          "lng": 86.9335,
          "lat": 21.4942,
          "status": "PASSED",
          "arrivedAt": { "$date": "2026-12-13T08:00:00.000Z" }
        }
      ],
      "destination": { "city": "Balasore", "state": "Odisha", "postalCode": "756001", "lng": 86.9335, "lat": 21.4942 },
      "progress": 1,
      "currentPosition": { "lng": 86.9335, "lat": 21.4942, "label": "Delivered · Balasore" }
    }
  },
  "__v": 0
}
```

## payments

`Payment` · Checkout deduplication, settlement and refunds.

`collection: payments` · `strict: true` · `timestamps: true` · `optimisticConcurrency: false`

| Field path | BSON type | Required | Default | Constraints / enums / ref | Description |
| --- | --- | --- | --- | --- | --- |
| `_id` | objectId | Yes | `ObjectId()` | — | Document identity |
| `orderId` | objectId | Yes | — | ref Order | Related order |
| `userId` | objectId | Yes | — | ref User | Owning account |
| `idempotencyKey` | string | Yes | — | trim | Client retry key within account |
| `requestHash` | string | Yes | — | trim | SHA-256 of address ID, method and optional coupon code |
| `provider` | string | Yes | — | trim · `STRIPE`, `DEMO_SIM`, `COD` | Chosen payment adapter |
| `providerSessionId` | string or null | No | — | — | Stripe checkout session identity |
| `checkoutUrl` | string or null | No | — | — | Redirect URL for pending hosted checkout |
| `paymentIntentId` | string or null | No | — | — | Intent for settlement and refund |
| `refundId` | string or null | No | — | — | Provider refund identity if issued |
| `amountCents` | number | Yes | — | min 0 · safe integer | Original order total |
| `currency` | string | Yes | `"inr"` | trim · immutable · inr on create, inr or usd on existing | Stored amount denomination |
| `status` | string | Yes | — | trim · `PENDING`, `DUE`, `PAID`, `FAILED`, `EXPIRED`, `CANCELLED`, `REFUND_PENDING`, `REFUNDED` | Settlement state mirrored by order |
| `createdAt` | date or null | No | `timestamp hook` | immutable | Insertion time when timestamping runs |
| `updatedAt` | date or null | No | `timestamp hook` | — | Most recent timestamped write |
| `__v` | number | No | `0 on insert` | version counter | Mongoose version key |

### Indexes

| Key pattern | Options | Queries and purpose |
| --- | --- | --- |
| `{"_id":1}` | Built-in, unique | Provider session attach and refund retry |
| `{"orderId":1}` | `{"unique":true}` | One payment per order, settlement and COD delivery |
| `{"providerSessionId":1}` | `{"unique":true,"sparse":true}` | Stripe webhook session lookup. Omit this field until attached |
| `{"userId":1,"idempotencyKey":1}` | `{"unique":true}` | Replay and concurrent checkout deduplication per user |
| `{"status":1,"updatedAt":1}` | Standard | Pending refund sweep by status prefix. The job does not sort by updatedAt |

### Sample document

```json
{
  "_id": { "$oid": "675000000000000000000012" },
  "orderId": { "$oid": "675000000000000000000010" },
  "userId": { "$oid": "675000000000000000000001" },
  "idempotencyKey": "example-checkout-0001",
  "requestHash": "[redacted SHA-256 digest]",
  "provider": "DEMO_SIM",
  "amountCents": 1139850,
  "currency": "inr",
  "status": "PAID",
  "createdAt": { "$date": "2026-12-10T04:00:00.000Z" },
  "updatedAt": { "$date": "2026-12-10T04:01:00Z" },
  "__v": 0
}
```

## reviews

`Review` · Product feedback, counters and per-user votes.

`collection: reviews` · `strict: true` · `timestamps: true` · `optimisticConcurrency: false`

| Field path | BSON type | Required | Default | Constraints / enums / ref | Description |
| --- | --- | --- | --- | --- | --- |
| `_id` | objectId | Yes | `ObjectId()` | — | Document identity |
| `userId` | objectId | Yes | — | ref User | Review author |
| `productId` | objectId | Yes | — | ref Product | Reviewed product |
| `orderId` | objectId | Yes | — | ref Order | Delivered purchase reference or synthetic seed reference |
| `authorName` | string or null | No | — | trim | Display name at submission |
| `authorLocation` | string or null | No | `""` | trim | Shipping city and state |
| `variantLabel` | string or null | No | `""` | trim | Formatted purchased options |
| `rating` | number | Yes | — | min 1 · max 5 · integer | Whole star rating |
| `title` | string or null | No | — | trim | Review headline |
| `body` | string or null | No | — | trim | Review text |
| `helpfulCount` | number or null | No | `0` | min 0 | Positive votes including seed baseline |
| `notHelpfulCount` | number or null | No | `0` | min 0 | Negative votes including seed baseline |
| `votes` | array or null | No | `[]` | select false | Embedded authenticated vote records |
| `votes[].userId` | objectId | Yes | — | ref User | Voting account |
| `votes[].value` | string | Yes | — | `helpful`, `not_helpful` | Vote direction |
| `votes[].updatedAt` | date or null | No | `Date.now` | — | Time vote was added or changed |
| `isVerifiedPurchase` | bool or null | No | `false` | — | Purchase verification flag, also set by demo fixtures |
| `createdAt` | date or null | No | `timestamp hook` | immutable | Insertion time when timestamping runs |
| `updatedAt` | date or null | No | `timestamp hook` | — | Most recent timestamped write |
| `__v` | number | No | `0 on insert` | version counter | Mongoose version key |

### Indexes

| Key pattern | Options | Queries and purpose |
| --- | --- | --- |
| `{"_id":1}` | Built-in, unique | Review lookup and conditional vote changes |
| `{"userId":1,"productId":1}` | `{"unique":true}` | Prevent a second review for one buyer and product |
| `{"productId":1,"helpfulCount":-1,"createdAt":-1}` | Standard | Product helpful ordering, with additional tie-breaking by _id |
| `{"productId":1,"isVerifiedPurchase":1,"rating":1,"createdAt":-1}` | Standard | Verified ratings, breakdowns and per-rating date filtering |
| `{"_id":1,"votes.userId":1}` | Standard | Vote membership within a review. The planner may prefer _id alone |

### Sample document

```json
{
  "_id": { "$oid": "675000000000000000000013" },
  "userId": { "$oid": "675000000000000000000001" },
  "orderId": { "$oid": "675000000000000000000010" },
  "productId": { "$oid": "675000000000000000000004" },
  "authorName": "Asha Example",
  "authorLocation": "Balasore, Odisha",
  "variantLabel": "Color Silver",
  "rating": 5,
  "title": "Comfortable fit",
  "body": "The ear cushions stay comfortable on my commute.",
  "helpfulCount": 1,
  "notHelpfulCount": 0,
  "votes": [
    {
      "userId": { "$oid": "675000000000000000000091" },
      "value": "helpful",
      "updatedAt": { "$date": "2026-12-15T09:40:00Z" }
    }
  ],
  "isVerifiedPurchase": true,
  "createdAt": { "$date": "2026-12-14T09:40:00Z" },
  "updatedAt": { "$date": "2026-12-15T09:40:00Z" },
  "__v": 0
}
```

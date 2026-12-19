# CaterPro Server

Backend API for **CaterPro**, a catering service management platform that connects customers with catering managers. Customers discover packages, submit event booking requests, track progress, review completed services, and report booking issues; managers manage packages and bookings; admins manage users, managers, categories, packages, bookings, reports, partner requests, and contact messages.

Built with Express and the official MongoDB Node.js driver in CommonJS.

- **Live API URL:** https://cater-pro-server.vercel.app
- **Client URL:** https://caterproclient.vercel.app
- **Database:** MongoDB database named in the `MONGODB_URI` path.
- **Authentication:** BetterAuth JWTs verified with the BetterAuth JWKS endpoint.

## Key Features

- Role-based access control for `customer`, `manager`, and `admin` using BetterAuth JWTs.
- Public category and package browsing with MongoDB-side search, category and price filters, price sorting, and pagination.
- Featured packages endpoint and public package details with menu items.
- Manager package CRUD with ownership checks; packages with bookings are hidden instead of deleted.
- Server-priced booking requests with package snapshots and a strict event progress workflow.
- Customer booking history, booking details, and pending-only cancellation.
- Stripe Checkout payments in test mode for completed, unpaid bookings with server-side BDT-to-USD conversion, transaction records, idempotent verification, customer/manager payment history, owner-scoped payment detail, and admin refunds.
- Customer, manager, and admin analytics computed with MongoDB aggregation pipelines, including revenue, monthly revenue, status distribution, popular packages, awaiting-payment bookings, and bookings per manager.
- In-app notifications for new bookings, accepted/rejected bookings, preparation/in-progress/completed updates, and successful payments, with latest-20 listing and mark-all-read.
- Manager accept/reject/progress actions limited to the owning manager.
- Admin user search, role changes, account activation/deactivation, category CRUD, package moderation, and booking monitoring.
- Verified reviews for completed, paid bookings with package `avgRating` and `reviewCount`, public package reviews, featured reviews, and owner booking review lookup.
- Booking issue reports for the booking's customer or manager, admin report resolution with notes, and admin-only booking flag moderation.
- Admin manager directory with package/booking counts, manager detail profiles, and promotion of registered users to managers.
- Partner request submission with one open request per user and admin approve/reject workflow.
- Public contact form and newsletter subscription endpoints with admin message listing.
- CaterPro Assistant AI chat route using live package data with automatic Gemini model fallback (`GEMINI_MODEL`, then `gemini-3.5-flash`, then `gemini-2.5-flash`).
- Security hardening: role and ownership checks on every protected route, server-managed fields, invalid ObjectId `400` responses, JSON `404`/error handlers, deactivated-user `403` enforcement, and MongoDB indexes for listings, reviews, transactions, reports, partner requests, newsletter emails, and notifications.
- Seed script for the five starter categories and indexes, a CLI script to promote a registered user to admin, and a demo-data seed script for managers.

## Tech Stack and npm Packages

- Node.js 20.19+
- `express` 5
- `mongodb` (official Node.js driver)
- `stripe` (Stripe Checkout sessions and refunds in test mode)
- `jose` (JWT verification against BetterAuth JWKS)
- `cors`
- `dotenv`

## Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your local environment file from the example and fill in your values:

   ```bash
   cp .env.example .env
   ```

3. Seed the starter categories into the database named in `MONGODB_URI`:

   ```bash
   npm run seed
   ```

4. Start the server:

   ```bash
   npm run dev
   ```

   For a regular start without file watching, run `npm start`.

The server listens on `http://localhost:5000` by default.

## Environment Variables

| Variable      | Required | Description                                                                |
| ------------- | -------- | -------------------------------------------------------------------------- |
| `PORT`        | No       | Local port. Defaults to `5000`.                                            |
| `CLIENT_URL`  | Yes      | Frontend origin for CORS and BetterAuth JWKS (`CLIENT_URL/api/auth/jwks`). |
| `MONGODB_URI` | Yes      | MongoDB connection string. The database name is read from the URI path before `?`. |
| `GEMINI_API_KEY` | Yes (for AI chat) | Google Gemini API key used by `POST /ai/chat`. Never expose it to the client. |
| `GEMINI_MODEL` | No       | Primary Gemini model. Defaults to `gemini-3.5-flash-lite` in `.env.example`. |
| `STRIPE_SECRET_KEY` | Yes (for payments) | Stripe **test mode** secret key used for Checkout Sessions and refunds. Never expose it to the client. |
| `USD_RATE`    | Yes (for payments) | BDT per 1 USD (positive number). Booking totals in BDT are divided by this rate when creating Stripe Checkout Sessions. |

Never commit `.env`. It is listed in `.gitignore`; use `.env.example` as the template. Use Stripe test keys only; no webhook is required because verification happens through `POST /payments/verify`.

## Scripts

| Command                              | Description                                                                                                 |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `npm run dev`                        | Start the API with file watching.                                                                           |
| `npm start`                          | Start the API.                                                                                              |
| `npm run seed`                       | Upsert the five starter categories and create indexes. Safe to run repeatedly.                              |
| `npm run seed-demo -- manager@example.com` | Seed 12 demo packages and 6 sample reviews for an existing `manager` user (skips if the manager already has packages). |
| `npm run make-admin -- admin@example.com` | Promote an existing BetterAuth user (matched by email) to `admin` and make sure the account is active.       |

Seeded categories: Wedding Catering, Corporate Catering, Birthday Catering, Outdoor Catering, Family Gathering Catering.

The admin account must register first (through the client/BetterAuth), then be promoted with:

```bash
npm run make-admin -- admin@example.com
```

### Demo Data

The demo seed requires an existing user whose role is `manager`:

```bash
npm run seed-demo -- manager@example.com
```

- Errors if the email is missing/unknown or the user's role is not `manager`.
- Skips the run if that manager already owns packages.
- Ensures the five starter categories exist, then inserts 12 available packages across all five categories (2-3 per category), priced BDT 350-1800, with `minGuests` 20-100, 6-8 menu items each, valid `foodCategory` values, and 6 featured packages.
- If the `reviews` collection is empty, inserts 6 sample reviews linked to demo packages with sample customer names.

### CORS and Errors

CORS only allows origins listed in `CLIENT_URL` (comma-separated origins are supported), sends credentials, allows the `Authorization` and `Content-Type` headers, and handles `OPTIONS` preflight requests. Unknown routes return JSON `404` (`{ "error": "Not found" }`), invalid JSON returns `400`, invalid ObjectId route params return `400`, duplicate-key conflicts return `409`, and unexpected failures return a generic `500` JSON error.

## Authentication

Send the BetterAuth JWT as a Bearer token:

```http
Authorization: Bearer YOUR_BETTERAUTH_JWT
```

`verifyToken` verifies the JWT signature and time claims with `jose` against the cached `${CLIENT_URL}/api/auth/jwks` key set. Issuer and audience are not strictly enforced because BetterAuth derives them from its own base URL. The user is loaded from the `user` collection in the database named in `MONGODB_URI` by the token `sub`, `id`, or `email` claim, and the current role is read from the database. Missing, invalid, expired, or unknown-user tokens receive `401`; verification failures log the jose error code and message without the token. Deactivated users (`active: false` or `banned: true`) receive `403`.

`requireRole(...roles)` checks the current database role attached to `req.user` after `verifyToken`. Users without an allowed role receive `403`.

Errors are returned as JSON in the form:

```json
{ "error": "Meaningful error message" }
```

## Roles

| Role       | Capabilities                                                                                              |
| ---------- | --------------------------------------------------------------------------------------------------------- |
| `customer` | Browse packages, create bookings, view/cancel own bookings, pay for own completed bookings through Stripe Checkout, verify payments, view own transactions/stats/notifications, review own completed paid bookings, report own bookings, request partner onboarding, update own profile. |
| `manager` | Manage own packages, view own bookings, view own payment history/stats/notifications, accept/reject pending bookings, advance confirmed bookings, report own bookings, update business profile. |
| `admin` | Manage users, managers, categories, packages, bookings, reports, booking flags, partner requests, and contact messages; view all transactions, issue Stripe refunds, view platform analytics. Cannot change or deactivate own account. |

## Routes

### Public

| Method | Route                    | Description                                                                                                      |
| ------ | ------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/`                      | API status message.                                                                                              |
| `GET`  | `/health`                | Pings the configured MongoDB database. Returns `200` when connected and `503` when unavailable.                |
| `GET`  | `/categories`            | List all categories sorted by name: `{ "categories": [...] }`.                                                   |
| `GET`  | `/packages`              | List available packages with filtering, sorting, and pagination. Returns `{ items, total, page, pages }`.       |
| `GET`  | `/packages/featured`     | Up to 6 featured available packages: `{ "items": [...], "total": 3 }`.                                          |
| `GET`  | `/packages/:id`          | Public details of an available package: `{ "package": {...} }`. Hidden or missing packages return `404`.       |
| `GET`  | `/reviews/featured`      | Latest 6 reviews with `rating >= 4`: `{ "items": [...], "reviews": [...], "total": n }`.                        |
| `GET`  | `/reviews/package/:packageId` | Public reviews for an available package with `items`, `reviews`, `total`, `reviewCount`, `avgRating`, and `averageRating`. |
| `POST` | `/contact`               | Submit a public contact message `{ name, email, message }`. Returns `201` with `{ message, contactMessage }`.   |
| `POST` | `/newsletter`            | Subscribe an email `{ email }`. Duplicate emails return `409` (case-insensitive).                               |
| `POST` | `/ai/chat`               | CaterPro Assistant chat `{ message, history? }`. Returns `{ reply, model }`; falls back through Gemini models and returns a friendly message if all fail. |

`GET /packages`, `GET /packages/featured`, and `GET /packages/:id` package responses include `avgRating` and `reviewCount` computed from the `reviews` collection (`0` when there are no reviews).

`GET /packages` query parameters:

| Parameter          | Description                                                                 |
| ------------------ | --------------------------------------------------------------------------- |
| `search`           | Case-insensitive search by package name.                                    |
| `category`         | Category name (case-insensitive) or category id.                            |
| `minPrice`         | Minimum `pricePerPerson` (non-negative number).                             |
| `maxPrice`         | Maximum `pricePerPerson` (non-negative number).                             |
| `sort`             | `price_asc`, `price_desc`, or `newest` (default).                            |
| `page`             | 1-based page number. Default `1`.                                           |
| `limit`            | Page size. Default `9`, maximum `100`.                                      |

Example:

```http
GET /packages?search=wedding&category=Wedding+Catering&minPrice=300&maxPrice=1000&sort=price_asc&page=1&limit=9
```

### Profile (Any Authenticated User)

| Method  | Route  | Description                                                                                       |
| ------- | ------ | ------------------------------------------------------------------------------------------------- |
| `GET`   | `/me`  | Current user profile: `{ "user": {...} }`.                                                        |
| `PATCH` | `/me`  | Update profile. Requires at least one field.                                                     |

`PATCH /me` fields:

- Any user: `name`, `image` (URL or `null`), `phone` (string or `null`).
- Managers only: `businessName`, `businessDescription`, `address`, `businessImage` (URL or `null`).
- Non-managers sending manager-only fields receive `403`.

### Customer Bookings (`customer` role)

| Method  | Route                     | Description                                                                                     |
| ------- | ------------------------- | ----------------------------------------------------------------------------------------------- |
| `POST`  | `/bookings`               | Create a booking request for an available package. Returns `201` with `{ "booking": {...} }`.   |
| `GET`   | `/bookings/my`            | List own bookings. Returns `{ items, total, page, pages }`.                                     |
| `GET`   | `/bookings/:id`           | View a booking. Owners, the owning manager, and admins may view it; others receive `403`.       |
| `PATCH` | `/bookings/:id/cancel`    | Cancel own booking only while `status` is `pending`. Otherwise returns `409`.                   |
| `POST`  | `/bookings/:id/report`    | Report a booking issue `{ reason }` (10-300 chars). Only that booking's customer or manager may report it. |

`POST /bookings` body:

```json
{
  "packageId": "665f...",
  "eventType": "Wedding Reception",
  "eventDate": "2027-01-15T10:00:00.000Z",
  "location": "Grand Hall, Dhaka",
  "guests": 100,
  "instructions": "Include vegetarian options."
}
```

Booking rules:

- `eventDate` must be in the future.
- `guests` must be an integer and at least the package's `minGuests`.
- The server loads the package from MongoDB, computes `totalAmount = pricePerPerson × guests` (rounded to 2 decimals), and ignores any client-supplied price, total, status, or payment status.
- The booking stores a snapshot of the package name, image, category, description, price per person, minimum guests, and menu items.
- New bookings start with `status: "pending"` and `paymentStatus: "pending"`.

`GET /bookings/my` supports `status`, `paymentStatus`, `eventDate` (`YYYY-MM-DD`), `search`, `page`, and `limit`.

Flagged bookings (`flagged: true`) are visible to admins only. They are excluded from customer and manager booking lists and return `404` on customer/manager booking detail, cancellation, workflow, reporting, and review-creation endpoints.

### Customer Payments

| Method | Route                | Description                                                                                                  |
| ------ | -------------------- | ------------------------------------------------------------------------------------------------------------ |
| `POST` | `/payments/checkout` | `customer` starts Stripe Checkout for an own completed, unpaid booking: `{ bookingId }`. Returns `201` with `{ url, sessionUrl, sessionId, transaction }`. |
| `POST` | `/payments/verify`   | `customer` verifies an own Checkout Session: `{ sessionId }`. Returns `200` with `{ transaction, booking }`. |
| `GET`  | `/payments/my`       | List the customer's own transactions. Supports `status`, `page`, `limit`.                                    |
| `GET`  | `/payments/manager`  | List transactions for the logged-in manager's bookings. Supports `status`, `page`, `limit`.                  |
| `GET`  | `/payments/:id`      | View a transaction. Allowed for its customer, its manager, or an admin; others receive `403`.                |

Payment rules:

- Checkout is allowed only for the customer's own booking with `status: "completed"` and `paymentStatus` not `"paid"`.
- Only one transaction is allowed per booking (`409` on a second checkout). Managers can never set a booking as paid.
- The backend reads `totalAmount` from the booking (BDT), converts it to USD using `USD_RATE` (BDT per USD), and creates a Stripe Checkout Session in test mode with `success_url = CLIENT_URL/payment/success?session_id={CHECKOUT_SESSION_ID}` and `cancel_url = CLIENT_URL/payment/cancel`.
- New transactions store `transactionId` (`TXN-...`), `bookingId`, `customerId`, `managerId`, `amount` (BDT), `method: "card"`, `status: "pending"`, `sessionId`, and `createdAt`.
- Verify retrieves the session from Stripe. If `payment_status` is `paid` for that customer's transaction, the transaction and booking are atomically updated to `paid` only when not already paid/refunded; repeated calls do nothing and do not duplicate notifications. If not paid, a pending transaction (and its booking if still unpaid) is marked `failed`. A paid verification also saves the Stripe payment intent for refunds.
- Refunded transactions are never downgraded by repeated verification.
- Every transaction returned by `GET /payments/my`, `GET /payments/manager`, `GET /admin/transactions`, and `GET /payments/:id` includes `packageName` and `customerName`, resolved from the linked booking/package and customer user record.

### Notifications

| Method  | Route                       | Description                                                                                         |
| ------- | --------------------------- | --------------------------------------------------------------------------------------------------- |
| `GET`   | `/notifications`            | Authenticated user's own notifications, newest first, limited to the latest 20. Returns `{ items, notifications, unreadCount }`. |
| `PATCH` | `/notifications/read-all`   | Mark all of the authenticated user's unread notifications as read. Returns `{ message, updated, modifiedCount, unreadCount: 0 }`. |

Notifications are stored in the `notifications` collection with `userId`, `type`, `title`, `message`, `bookingId`, `transactionId`, `metadata`, `read`, `createdAt`, and `updatedAt`.

Notification events:

- New booking created → manager (`new_booking`).
- Booking accepted → customer (`booking_accepted`).
- Booking rejected → customer (`booking_rejected`).
- Progress set to `preparation`, `in_progress`, or `completed` → customer (`booking_preparation`, `booking_in_progress`, `booking_completed`).
- Payment verified as paid → customer (`payment_success`, created once per payment).

### Reviews

| Method | Route                       | Description                                                                                       |
| ------ | --------------------------- | ------------------------------------------------------------------------------------------------- |
| `POST` | `/reviews`                  | `customer` creates a review for their own booking: `{ bookingId, rating, comment }`. Returns `201` with `{ review }`. |
| `GET`  | `/reviews/booking/:bookingId` | Customer booking owner only: returns `{ review }` or `{ review: null }` for the owner's `completed`, `paid` booking. Non-owners receive `403`; non-completed or unpaid bookings receive `409`. |
| `GET`  | `/reviews/package/:packageId` | Public list of reviews for an available package.                                                |
| `GET`  | `/reviews/featured`         | Public latest 6 reviews with `rating >= 4`.                                                       |

Review rules:

- Only the booking's `customer` may submit a review or look up the booking's review via `/reviews/booking/:bookingId`; other roles or customers receive `403`.
- The booking must be `completed` and have `paymentStatus: "paid"` (otherwise `409`).
- `rating` must be an integer from `1` to `5`; `comment` must be 5-300 characters.
- One review per booking (duplicate attempts return `409`).
- The server saves `customerName`, `customerImage`, `packageId`, and `packageName` from the authenticated user and booking; client-supplied ownership or package fields are ignored.

### Partner Requests

| Method | Route | Description                                                                                         |
| ------ | ----- | --------------------------------------------------------------------------------------------------- |
| `POST` | `/partner-requests` | Any logged-in user submits `{ businessName, phone, address, message }`. A user may have only one `open` request at a time (`409` otherwise). |

### Manager Packages and Bookings (`manager` role)

| Method   | Route                          | Description                                                                                              |
| -------- | ------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `POST`   | `/packages`                    | Create a package owned by the logged-in manager. `featured` is admin-only.                              |
| `GET`    | `/packages/mine`               | List own packages (including hidden). Supports `search`, `category`, `status`, `minPrice`, `maxPrice`, `sort`, `page`, `limit`. |
| `PUT`    | `/packages/:id`                | Update own package fields (partial updates allowed). Other managers receive `403`.                      |
| `DELETE` | `/packages/:id`                | Delete own package. If the package has bookings it is kept and set to `status: "hidden"` instead.       |
| `GET`    | `/manager/bookings`            | List bookings owned by the logged-in manager. Supports `status`, `paymentStatus`, `eventDate`, `search`, `page`, `limit`. |
| `PATCH`  | `/bookings/:id/accept`         | Accept own `pending` booking → `confirmed`.                                                              |
| `PATCH`  | `/bookings/:id/reject`         | Reject own `pending` booking → `rejected`.                                                               |
| `PATCH`  | `/bookings/:id/status`         | Advance own confirmed booking progress: `preparation`, `in_progress`, `completed`. Body: `{ "status": "preparation" }`. |

Package fields:

- `name` (required, 2-120 characters)
- `description` (required, 2-2000 characters)
- `category` (required category name or id; must exist)
- `image` (required http/https URL)
- `pricePerPerson` (required number, minimum `0.01`)
- `minGuests` (required integer, minimum `1`)
- `menuItems` (required array of `{ name, description, foodCategory, image }`; `image` is optional URL)
- `additionalInfo` (optional string, default `""`)
- `status` (`available` or `hidden`, default `available`)
- `featured` (boolean, admin-only; default `false`; ignored/blocked for managers)
- Server-managed: `managerId`, `managerName`, `businessName`, `createdAt`, `updatedAt`

Progress workflow (strictly forward):

```text
pending → confirmed → preparation → in_progress → completed
pending → rejected
pending → cancelled (by customer)
```

Accepting, rejecting, or updating a booking owned by another manager returns `403`. Invalid transitions return `409`. `paymentStatus` remains `pending` after completion until the customer completes Stripe payment verification; managers cannot mark it as paid.

### Admin (`admin` role)

| Method   | Route                        | Description                                                                                          |
| -------- | ---------------------------- | ---------------------------------------------------------------------------------------------------- |
| `GET`    | `/admin/users`               | List users with `{ items, total, page, pages }`. Query: `search` (name/email), `role`, `page`, `limit`. |
| `PATCH`  | `/admin/users/:id/role`      | Change a user's role. Body: `{ "role": "customer" \| "manager" \| "admin" }`.                        |
| `PATCH`  | `/admin/users/:id/active`    | Activate/deactivate an account. Body: `{ "active": true \| false }`. Sets BetterAuth `banned` to match. |
| `POST`   | `/admin/categories`          | Create a category from `{ name, description, image }`.                                               |
| `PUT`    | `/admin/categories/:id`      | Update a category from `{ name, description, image }`.                                               |
| `DELETE` | `/admin/categories/:id`      | Delete a category. Returns `409` if any package uses it.                                             |
| `GET`    | `/admin/packages`            | List all packages across managers. Supports `search`, `category`, `status`, `featured`, `managerId`, `minPrice`, `maxPrice`, `sort`, `page`, `limit`. |
| `PATCH`  | `/admin/packages/:id`        | Update any package field, including `status` and `featured`.                                          |
| `DELETE` | `/admin/packages/:id`        | Delete a package, or hide it with `status: "hidden"` when it has bookings.                            |
| `GET`    | `/admin/bookings`            | List all bookings (including flagged). Supports `search`, `managerId`, `eventDate`, `paymentStatus`, `status`, `flagged`, `page`, `limit`. |
| `PATCH`  | `/admin/bookings/:id/flag`   | Flag/unflag a booking. Body: `{ "flagged": true \| false }`.                                        |
| `GET`    | `/admin/reports`             | List booking reports. Supports `status` (`open` or `resolved`), `page`, `limit`.                     |
| `PATCH`  | `/admin/reports/:id`         | Update a report. Body: `{ "status": "open" \| "resolved", "adminNote": "..." }` (note optional, max 1000 chars). |
| `GET`    | `/admin/managers`            | List manager users with `name`, `email`, `businessName`, `active`, `packagesCount`, and `bookingsCount`. |
| `GET`    | `/admin/managers/:id`        | Manager profile plus `packages` and `bookings` arrays and counts. Customers/unknown ids return `404`. |
| `POST`   | `/admin/managers`            | Promote an existing registered user by `{ "email": "..." }`. Missing user returns `404`; existing manager/admin returns `409`. |
| `GET`    | `/admin/partner-requests`    | List partner requests. Supports `status` (`open`, `approved`, `rejected`), `page`, `limit`.          |
| `PATCH`  | `/admin/partner-requests/:id/approve` | Approve an open partner request, set the user's role to `manager`, and mark status `approved`.  |
| `PATCH`  | `/admin/partner-requests/:id/reject`  | Reject an open partner request and mark status `rejected`.                                       |
| `GET`    | `/admin/messages`            | List contact-form messages. Supports `page`, `limit`.                                               |
| `GET`    | `/admin/transactions`        | List all payment transactions. Supports `status` (`pending`, `paid`, `failed`, `refunded`), `page`, `limit`. Returns `{ items, transactions, total, page, pages }`. |
| `PATCH`  | `/admin/transactions/:id/refund` | Refund a paid transaction through Stripe, set transaction status to `refunded`, and set booking `paymentStatus` to `refunded`. Pending/failed transactions return `409`; already-refunded transactions return `200` with `alreadyRefunded: true` without another Stripe refund. |

`GET /admin/bookings` filters:

- `search`: matches customer name, customer email, or package name (case-insensitive).
- `managerId`: exact manager id.
- `eventDate`: `YYYY-MM-DD` (UTC day range).
- `paymentStatus`: `pending`, `paid`, `failed`, `refunded`.
- `status`: `pending`, `confirmed`, `preparation`, `in_progress`, `completed`, `rejected`, `cancelled`.
- `flagged`: `true` or `false`.

Partner request and report state rules:

- Only `open` partner requests can be approved or rejected; already processed requests return `409`.
- Approving a request for an `admin` account returns `409` to avoid demoting admins.
- Rejected requests do not change the user's role; the user may submit a new request.
- Reports start with `status: "open"`; admins can resolve/reopen them and optionally store `adminNote`.
- Flagged bookings are visible only to admins; customers and managers cannot list or access them.

Admins cannot change their own role or deactivate their own account (`400`). Deactivated users (`active: false` or `banned: true`) receive `403` from `verifyToken` on every protected request.

## Analytics

All analytics are computed with MongoDB aggregation pipelines only.

| Method | Route             | Role       | Fields returned                                                                                                                                                                                                                      |
| ------ | ----------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET`  | `/stats/customer` | `customer` | `totalBookings`, `pending`, `confirmed`, `completed`, `totalPaid`, `recentBookings` (latest 5; also exposed as `recent`).                                                                                                            |
| `GET`  | `/stats/manager`  | `manager`  | `totalPackages`, `totalRequests`, `confirmed`, `completed`, `totalRevenue`, `awaitingPayment: { count, amount }`, `successfulTransactions`, `monthlyRevenue: [{ month, revenue }]`, `statusDistribution: [{ status, count }]`, `popularPackages: [{ name, count }]`. |
| `GET`  | `/stats/admin`    | `admin`    | `totalCustomers`, `totalManagers`, `totalPackages`, `totalBookings`, `completedEvents`, `totalRevenue`, `monthlyRevenue: [{ month, revenue }]`, `statusDistribution: [{ status, count }]`, `popularPackages: [{ name, count }]`, `bookingsPerManager: [{ manager, count }]`, `awaitingPayment` (completed unpaid booking list). |

Analytics rules:

- Customer stats are scoped to the logged-in customer's own unflagged bookings; manager stats to the logged-in manager's own unflagged bookings, packages, and transactions; admin stats are platform-wide.
- Revenue metrics sum `amount` for transactions with `status: "paid"` (refunded, failed, and pending transactions are excluded). `monthlyRevenue.month` uses `YYYY-MM` from `paidAt` (falling back to `createdAt`).
- `awaitingPayment` means bookings with `status: "completed"` and `paymentStatus` neither `"paid"` nor `"refunded"`.
- `statusDistribution` and `popularPackages` are sorted by count descending; `monthlyRevenue` is sorted by month ascending.

## Response Shape Examples

`GET /me`:

```json
{
  "user": {
    "id": "user-id",
    "name": "Customer Name",
    "email": "customer@example.com",
    "image": null,
    "phone": "+8801700000000",
    "role": "customer",
    "businessName": null,
    "businessDescription": null,
    "address": null,
    "businessImage": null,
    "active": true
  }
}
```

`POST /bookings`:

```json
{
  "booking": {
    "id": "booking-id",
    "customerId": "customer-id",
    "customerName": "Customer Name",
    "customerEmail": "customer@example.com",
    "packageId": "package-id",
    "packageName": "Royal Wedding Feast",
    "packageImage": "https://example.com/wedding.jpg",
    "packageCategory": "Wedding Catering",
    "packageDescription": "A grand wedding catering package.",
    "packagePricePerPerson": 500,
    "packageMinGuests": 50,
    "packageMenuItems": [{ "name": "Kacchi Biryani", "description": "...", "foodCategory": "Main Course", "image": "..." }],
    "managerId": "manager-id",
    "managerName": "Manager Name",
    "businessName": "Spice House",
    "eventType": "Wedding Reception",
    "eventDate": "2027-01-15T10:00:00.000Z",
    "location": "Grand Hall, Dhaka",
    "guests": 100,
    "instructions": "Include vegetarian options.",
    "totalAmount": 50000,
    "status": "pending",
    "paymentStatus": "pending",
    "createdAt": "2026-12-18T00:00:00.000Z",
    "updatedAt": "2026-12-18T00:00:00.000Z"
  }
}
```

## Project Structure

```text
src/
  app.js                 Express app, middleware, CORS, route mounting, errors
  db.js                  Cached MongoDB client and database helpers
  server.js              Local server entry point
  middleware/auth.js     BetterAuth JWT verification and role authorization
  lib/
    errors.js            HttpError and async route wrapper
    validation.js        Shared input/query validation helpers
    users.js             BetterAuth user lookups and serializers
    categories.js        Category validation and serializer
    packages.js          Package validation, filters, pagination, rating stats
    bookings.js          Booking validation, pricing, filters, status flow
    reviews.js           Review validation, serializers, package rating stats
    reports.js           Booking report validation and serializer
    partnerRequests.js   Partner request validation and serializer
    messages.js          Contact message and newsletter validation/serializers
    ai.js                Gemini chat client with model fallback list
    payments.js          Stripe client, checkout/verify validation, transaction helpers
    stats.js             Customer, manager, and admin aggregation pipelines
    notifications.js     Notification creation helper and serializer
    indexes.js           MongoDB index creation for all collections
  routes/
    me.js                GET/PATCH /me
    categories.js        GET /categories
    packages.js          Public package routes and manager package CRUD
    bookings.js          Customer booking routes, manager workflow, booking reports, notifications
    manager.js           GET /manager/bookings
    reviews.js           Review creation and public/owner review routes
    partnerRequests.js   POST /partner-requests
    contact.js           POST /contact and POST /newsletter
    ai.js                POST /ai/chat
    payments.js          Stripe checkout, verify, customer/manager transaction lists, detail
    stats.js             GET /stats/customer, /stats/manager, /stats/admin
    notifications.js     GET /notifications and PATCH /notifications/read-all
    admin.js             /admin/* routes including transactions and refunds
scripts/
  seed.js                Seeds five categories and creates indexes
  seed-categories.js     Shared starter category upsert helper
  seed-demo.js           Seeds 12 demo packages and sample reviews for a manager
  make-admin.js          Promotes a registered user to admin
.env.example             Environment variable template
```

## Deploying to Vercel

This project is ready for Vercel's zero-configuration Express support. `src/app.js` exports the Express app, so Vercel can deploy it as a single Function without a `vercel.json` or a custom build command.

1. Push the repository to GitHub, GitLab, or Bitbucket.
2. Import the repository at [vercel.com/new](https://vercel.com/new).
3. Add `MONGODB_URI` and `CLIENT_URL` (your deployed frontend origin, or comma-separated origins) in the project's environment variables. `PORT` is not needed on Vercel.
4. Deploy with the default build settings.
5. Run `npm run seed` locally against the production `MONGODB_URI` (or seed through your database tooling) to create starter categories and indexes.
6. Register the admin account through the deployed client, then run `npm run make-admin -- admin@example.com` locally with the production `MONGODB_URI`.
7. Optionally seed demo packages/reviews for a registered manager with `npm run seed-demo -- manager@example.com`.

Make sure your MongoDB deployment accepts connections from Vercel.

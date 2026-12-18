# CaterPro Server

Backend API for **CaterPro**, a catering service management platform that connects customers with catering managers. Customers discover packages, submit event booking requests, and track progress; managers manage packages and bookings; admins manage users, categories, packages, and bookings.

Built with Express and the official MongoDB Node.js driver in CommonJS.

- **Live API URL:** add your Vercel deployment URL here after deploying (`https://<your-project>.vercel.app`).
- **Database:** MongoDB database `caterpro`.
- **Authentication:** BetterAuth JWTs verified with the BetterAuth JWKS endpoint.

## Key Features

- Role-based access control for `customer`, `manager`, and `admin` using BetterAuth JWTs.
- Public category and package browsing with MongoDB-side search, category and price filters, price sorting, and pagination.
- Featured packages endpoint and public package details with menu items.
- Manager package CRUD with ownership checks; packages with bookings are hidden instead of deleted.
- Server-priced booking requests with package snapshots and a strict event progress workflow.
- Customer booking history, booking details, and pending-only cancellation.
- Manager accept/reject/progress actions limited to the owning manager.
- Admin user search, role changes, account activation/deactivation, category CRUD, package moderation, and booking monitoring.
- Seed script for the five starter categories and a CLI script to promote a registered user to admin.

## Tech Stack and npm Packages

- Node.js 20.19+
- `express` 5
- `mongodb` (official Node.js driver)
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

3. Seed the starter categories into the `caterpro` database:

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
| `MONGODB_URI` | Yes      | MongoDB connection string. The app always uses the `caterpro` database.    |

Never commit `.env`. It is listed in `.gitignore`; use `.env.example` as the template.

## Scripts

| Command                              | Description                                                                                                 |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `npm run dev`                        | Start the API with file watching.                                                                           |
| `npm start`                          | Start the API.                                                                                              |
| `npm run seed`                       | Upsert the five starter categories and create indexes. Safe to run repeatedly.                              |
| `npm run make-admin -- <email>`      | Promote an existing BetterAuth user (matched by email) to `admin` and make sure the account is active.       |

Seeded categories: Wedding Catering, Corporate Catering, Birthday Catering, Outdoor Catering, Family Gathering Catering.

The admin account must register first (through the client/BetterAuth), then be promoted with:

```bash
npm run make-admin -- admin@example.com
```

## Authentication

Send the BetterAuth JWT as a Bearer token:

```http
Authorization: Bearer <token>
```

`verifyToken` verifies the token with `jose` against `${CLIENT_URL}/api/auth/jwks`, checks issuer and audience against `CLIENT_URL`, then loads the user and current role from the `user` collection in the `caterpro` database. Missing, invalid, expired, or unknown-user tokens receive `401`. Deactivated users (`active: false` or `banned: true`) receive `403`.

`requireRole(...roles)` checks the current database role attached to `req.user` after `verifyToken`. Users without an allowed role receive `403`.

Errors are returned as JSON in the form:

```json
{ "error": "Meaningful error message" }
```

## Roles

| Role       | Capabilities                                                                                              |
| ---------- | --------------------------------------------------------------------------------------------------------- |
| `customer` | Browse packages, create bookings, view own bookings, cancel own pending bookings, update own profile.      |
| `manager`  | Manage own packages, view own bookings, accept/reject pending bookings, update progress on confirmed ones.|
| `admin`    | Manage users, categories, all packages, and view all bookings. Cannot change or deactivate own account.   |

## Routes

### Public

| Method | Route                    | Description                                                                                                      |
| ------ | ------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/`                      | API status message.                                                                                              |
| `GET`  | `/health`                | Pings the `caterpro` database. Returns `200` when connected and `503` when unavailable.                          |
| `GET`  | `/categories`            | List all categories sorted by name: `{ "categories": [...] }`.                                                   |
| `GET`  | `/packages`              | List available packages with filtering, sorting, and pagination. Returns `{ items, total, page, pages }`.       |
| `GET`  | `/packages/featured`     | Up to 6 featured available packages: `{ "items": [...], "total": 3 }`.                                          |
| `GET`  | `/packages/:id`          | Public details of an available package: `{ "package": {...} }`. Hidden or missing packages return `404`.       |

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

Accepting, rejecting, or updating a booking owned by another manager returns `403`. Invalid transitions return `409`. `paymentStatus` remains `pending` after completion; managers cannot mark it as paid.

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
| `GET`    | `/admin/bookings`            | List all bookings. Supports `search`, `managerId`, `eventDate`, `paymentStatus`, `status`, `page`, `limit`. |

`GET /admin/bookings` filters:

- `search`: matches customer name, customer email, or package name (case-insensitive).
- `managerId`: exact manager id.
- `eventDate`: `YYYY-MM-DD` (UTC day range).
- `paymentStatus`: `pending`, `paid`, `failed`, `refunded`.
- `status`: `pending`, `confirmed`, `preparation`, `in_progress`, `completed`, `rejected`, `cancelled`.

Admins cannot change their own role or deactivate their own account (`400`).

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
    packages.js          Package validation, filters, pagination, serializer
    bookings.js          Booking validation, pricing, filters, status flow
  routes/
    me.js                GET/PATCH /me
    categories.js        GET /categories
    packages.js          Public package routes and manager package CRUD
    bookings.js          Customer booking routes and manager accept/reject/status
    manager.js           GET /manager/bookings
    admin.js             /admin/* routes
scripts/
  seed.js                Seeds five categories and creates indexes
  make-admin.js          Promotes a registered user to admin
.env.example             Environment variable template
```

## Deploying to Vercel

This project is ready for Vercel's zero-configuration Express support. `src/app.js` exports the Express app, so Vercel can deploy it as a single Function without a `vercel.json` or a custom build command.

1. Push the repository to GitHub, GitLab, or Bitbucket.
2. Import the repository at [vercel.com/new](https://vercel.com/new).
3. Add `MONGODB_URI` and `CLIENT_URL` (your deployed frontend origin, or comma-separated origins) in the project's environment variables. `PORT` is not needed on Vercel.
4. Deploy with the default build settings.
5. Run `npm run seed` locally against the production `MONGODB_URI` (or seed through your database tooling) to create starter categories.
6. Register the admin account through the deployed client, then run `npm run make-admin -- <admin-email>` locally with the production `MONGODB_URI`.

Make sure your MongoDB deployment accepts connections from Vercel.

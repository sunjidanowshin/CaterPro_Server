# CaterPro Server

Backend API for CaterPro, a catering service management platform. It uses Express and the official MongoDB Node.js driver in CommonJS.

## Tech Stack

- Node.js 20.19+
- Express 5
- MongoDB Node.js driver
- jose
- cors
- dotenv

## Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your local environment file from the example and fill in your values:

   ```bash
   cp .env.example .env
   ```

3. Start the server:

   ```bash
   npm run dev
   ```

   For a regular start without file watching, run `npm start`.

The server listens on `http://localhost:5000` by default.

## Environment Variables

| Variable      | Required | Description                                                                 |
| ------------- | -------- | --------------------------------------------------------------------------- |
| `PORT`        | No       | Local port. Defaults to `5000`.                                             |
| `CLIENT_URL`  | Yes      | Frontend origin for CORS and BetterAuth JWKS (`CLIENT_URL/api/auth/jwks`).  |
| `MONGODB_URI` | Yes      | MongoDB connection string. The app always uses the `caterpro` database.    |

Never commit `.env`. It is listed in `.gitignore`; use `.env.example` as the template.

## Routes

| Method | Route     | Description                                                                            |
| ------ | --------- | -------------------------------------------------------------------------------------- |
| `GET`  | `/`       | API status message.                                                                    |
| `GET`  | `/health` | Pings the `caterpro` database. Returns `200` when connected and `503` when unavailable. |
| `GET`  | `/me`     | Protected profile of the authenticated user. Requires a Bearer token.                   |

Example health response:

```json
{ "status": "ok", "database": "connected" }
```

## Authentication

Send the BetterAuth JWT as a Bearer token:

```http
Authorization: Bearer <token>
```

`verifyToken` verifies the token with `jose` against `${CLIENT_URL}/api/auth/jwks`, checks its issuer and audience against `CLIENT_URL`, then loads the user and role from the `user` collection in the `caterpro` database. Missing, invalid, expired, or unknown-user tokens receive `401`.

`requireRole(...roles)` checks the database role attached to `req.user` after `verifyToken`, for example:

```js
const { verifyToken, requireRole } = require('./middleware/auth');

app.get('/admin-example', verifyToken, requireRole('admin'), (req, res) => {
  res.json({ user: req.user });
});
```

Users without an allowed role receive `403`.

Successful `GET /me` response:

```json
{
  "user": {
    "id": "user-id",
    "name": "Customer Name",
    "email": "customer@example.com",
    "image": null,
    "role": "customer"
  }
}
```

## Project Structure

```text
src/
  app.js                Express app, middleware, CORS, and routes
  db.js                 MongoDB client cache and database helpers
  server.js             Local server entry point
  middleware/auth.js    JWT verification and role authorization
.env.example            Environment variable template
```

## Deploying to Vercel

This project is ready for Vercel's zero-configuration Express support. `src/app.js` exports the Express app, so Vercel can deploy it as a single Function without a `vercel.json` or a custom build command.

1. Push the repository to GitHub, GitLab, or Bitbucket.
2. Import the repository at [vercel.com/new](https://vercel.com/new).
3. Add `MONGODB_URI` and `CLIENT_URL` (your deployed frontend origin) in the project's environment variables. `PORT` is not needed on Vercel.
4. Deploy with the default build settings.

Make sure your MongoDB deployment accepts connections from Vercel.

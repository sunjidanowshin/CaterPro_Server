# CaterPro Server

Backend API for CaterPro, a catering service management platform. It uses Express and the official MongoDB Node.js driver in CommonJS.

## Tech Stack

- Node.js 20.19+
- Express 5
- MongoDB Node.js driver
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
| `CLIENT_URL`  | Yes      | Frontend origin allowed by CORS. Comma-separated origins are also accepted. |
| `MONGODB_URI` | Yes      | MongoDB connection string. The app always uses the `caterpro` database.    |

Never commit `.env`. It is listed in `.gitignore`; use `.env.example` as the template.

## Routes

| Method | Route     | Description                                                                            |
| ------ | --------- | -------------------------------------------------------------------------------------- |
| `GET`  | `/`       | API status message.                                                                    |
| `GET`  | `/health` | Pings the `caterpro` database. Returns `200` when connected and `503` when unavailable. |

Example health response:

```json
{ "status": "ok", "database": "connected" }
```

## Project Structure

```text
src/
  app.js      Express app, middleware, CORS, and routes
  db.js       MongoDB client cache and database helpers
  server.js   Local server entry point
.env.example  Environment variable template
```

## Deploying to Vercel

This project is ready for Vercel's zero-configuration Express support. `src/app.js` exports the Express app, so Vercel can deploy it as a single Function without a `vercel.json` or a custom build command.

1. Push the repository to GitHub, GitLab, or Bitbucket.
2. Import the repository at [vercel.com/new](https://vercel.com/new).
3. Add `MONGODB_URI` and `CLIENT_URL` (your deployed frontend origin) in the project's environment variables. `PORT` is not needed on Vercel.
4. Deploy with the default build settings.

Make sure your MongoDB deployment accepts connections from Vercel.

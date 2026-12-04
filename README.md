# Assignment 8 Server

Express + MongoDB backend for the **Social Development Events Platform** (Assignment 8, category Hermione). It also contains compatibility endpoints for the uploaded StudyCircle client: groups, products, and the earlier blood-donor form.

## Features

- Public upcoming-event list, event details, and six-event recent endpoint
- Authenticated event creation and event joining
- Joined events and user-created event lists
- Event update/delete restricted to the verified creator
- Better Auth JWT verification using the client application's JWKS endpoint
- MongoDB persistence, unique event registration index, and supporting indexes
- Request validation, safe JSON errors, CORS allow-list, Helmet, and rate limiting
- Existing StudyCircle group CRUD/join and product CRUD API paths
- Legacy `/new-groups` blood-donor form endpoints from the uploaded client
- Render deployment and Vercel-compatible Express entry point

## Tech stack

Node.js 20.19+, Express 5, MongoDB Node driver 7, `jose`, Better Auth JWT/JWKS, Zod, Helmet, CORS, dotenv, and express-rate-limit.

## Folder structure

```text
Assignment-8-Server-Production/
├── index.js
├── package.json
├── package-lock.json
├── .env.example
├── .gitignore
├── vercel.json
├── README.md
├── src/
│   ├── app.js
│   ├── config/
│   │   ├── db.js
│   │   └── env.js
│   ├── middleware/
│   │   └── auth.js
│   ├── routes/
│   │   ├── events.js
│   │   ├── groups.js
│   │   ├── group-user.js
│   │   ├── products.js
│   │   └── legacy.js
│   └── utils/
│       ├── asyncHandler.js
│       └── validation.js
└── test/
    └── validation.test.js
```

## Install and run locally

From the extracted folder:

```bash
npm ci
cp .env.example .env
```

Open `.env` and fill in `MONGODB_URI`. For local testing, `CLIENT_URL` should be the origin of the Next.js app, usually `http://localhost:3000`. Then:

```bash
npm run dev
```

The server listens on `http://localhost:8000` by default. Visit `/health` to check server status. MongoDB is connected at startup on persistent hosting and lazily when API data is requested in serverless deployments.

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `MONGODB_URI` | Yes | MongoDB Atlas or local MongoDB connection string |
| `DB_NAME` | No | Database name; defaults to `studycircle` |
| `CLIENT_URL` | Recommended | Better Auth client origin; defaults to `http://localhost:3000` |
| `AUTH_JWKS_URL` | No | Better Auth JWKS URL; defaults to `${CLIENT_URL}/api/auth/jwks` |
| `JWT_ISSUER` | No | JWT issuer; defaults to `CLIENT_URL` |
| `JWT_AUDIENCE` | No | JWT audience; defaults to `CLIENT_URL` |
| `CORS_ORIGINS` | Recommended | Comma-separated allowed browser origins |
| `PORT` | No | Hosting provider's port; local default `8000` |
| `NODE_ENV` | No | Use `production` on deployment |

Never commit `.env`. Use the actual deployed Next.js origin, without a trailing slash, in production. Set `AUTH_JWKS_URL` only if the Better Auth endpoint differs from the default.

## MongoDB setup

1. Create a MongoDB Atlas cluster, or use an existing cluster.
2. Create a database user and allow the server's outbound IP/network in Atlas Network Access. For Render, use an appropriate network rule rather than exposing the cluster broadly when possible.
3. Copy the driver connection string and replace the username/password placeholders.
4. Set `MONGODB_URI` and `DB_NAME` in `.env` locally and in the hosting dashboard.
5. The API creates indexes automatically when its data collections are first used.

The Express API defaults to database `studycircle`, matching the uploaded server's database name. The uploaded client's Better Auth file uses `studycircling` (extra `g`) for its auth database. This naming difference is not automatically changed by this server. Keep the Better Auth JWKS endpoint reachable and make sure the client and API use the same `CLIENT_URL`/issuer/audience values.

## Authentication

The Next.js client uses Better Auth's JWT plugin and `jwtClient()`. The API expects:

```http
Authorization: Bearer <token-from-authClient.token()>
```

The API verifies the signature with the client's `/api/auth/jwks` endpoint and checks issuer and audience. The user's email and ID are taken from verified JWT claims, not from a request body. If your Better Auth deployment uses a different base URL, set `CLIENT_URL`, `JWT_ISSUER`, `JWT_AUDIENCE`, and optionally `AUTH_JWKS_URL` to match it.

## API endpoints

### Assignment 8 events

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/events?limit=6` | Public | Upcoming events ordered by event date |
| GET | `/events/recent?limit=6` | Public | Six upcoming events for the home page |
| GET | `/events/:id` | Public | Event details and registration count |
| POST | `/events` | JWT | Create event |
| GET | `/events/mine` | JWT | Events created by the current user |
| GET | `/events/joined` | JWT | Events joined by the current user, sorted by event date |
| POST | `/events/:id/join` | JWT | Join an upcoming event; duplicate joins are rejected |
| PUT/PATCH | `/events/:id` | JWT + owner | Update own event |
| DELETE | `/events/:id` | JWT + owner | Delete own event and its registrations |

Event create/update fields:

```json
{
  "title": "Community Cleanup",
  "description": "Clean the local park and nearby streets.",
  "eventType": "Cleanup",
  "imageUrl": "https://example.com/event.jpg",
  "location": "Dhaka, Bangladesh",
  "eventDate": "2027-01-15T09:00:00.000Z"
}
```

`eventDate` must be a valid future date. `creatorId` and `creatorEmail` are assigned from the verified JWT and must not be sent by the client.

### StudyCircle compatibility routes

| Method | Endpoint | Access |
|---|---|---|
| GET | `/groups` | Public |
| GET | `/groups/:id` | Public |
| POST | `/groups` | JWT |
| POST | `/groups/:id/join` | JWT |
| GET | `/my-groups/:email` | JWT, email must match token |
| GET | `/joined-groups/:email` | JWT, email must match token |
| PUT/DELETE | `/groups/:id` | JWT + owner |
| GET | `/products` and `/products/:id` | Public |
| POST | `/products` | JWT |
| PATCH/PUT/DELETE | `/products/:id` | JWT + owner |
| GET/POST | `/new-groups` | Public compatibility for the earlier blood-donor form |

The uploaded client currently omits Bearer tokens from some protected calls (group join, group update/delete, joined/my group reads, and product creation). Add `getTokenFromClient()` and the Authorization header to those calls before using these protected operations. This is intentional: the API does not trust body-supplied email addresses or allow anonymous writes to user-owned records.

## Deployment to Render

1. Push the server folder to a GitHub repository.
2. In Render, create a **Web Service** connected to that repository.
3. Runtime: Node.
4. Build command: `npm ci`
5. Start command: `npm start`
6. Add the environment variables listed above. Set `NODE_ENV=production`, `MONGODB_URI`, `DB_NAME`, `CLIENT_URL`, `JWT_ISSUER`, `JWT_AUDIENCE`, `AUTH_JWKS_URL`, and `CORS_ORIGINS` to the real deployment values.
7. Deploy and open `https://<your-render-service>/health`.
8. Confirm the root endpoint returns the API status and test a protected route with a real Better Auth token.

## Deploy to Vercel

The included `vercel.json` routes requests to `index.js`. Import the project as a Node.js project and configure the same environment variables. Vercel supplies `PORT`/serverless handling. The app connects to MongoDB lazily for API requests. For a long-running Express API, Render or another Node web service is the simpler recommended deployment target.

## Connect the Next.js client

Set the client's `NEXT_PUBLIC_SERVER_URL` to the deployed API origin, for example:

```env
NEXT_PUBLIC_SERVER_URL=https://your-api.onrender.com
```

Also set the client-side Better Auth variables correctly:

```env
BETTER_AUTH_URL=https://your-client.vercel.app
BETTER_AUTH_SECRET=<long-random-secret>
MONGODB_URI=<auth-database-connection-string>
```

The Better Auth base URL and API `CLIENT_URL`/JWT issuer/audience must match. Use a consistent trailing-slash-free origin.

## Push to GitHub without overwriting an existing repository

First inspect the target repository:

```bash
git remote -v
git status
```

If you already cloned the repository, copy the project files into that working tree without deleting existing files, then review `git status` and `git diff` before committing.

If this extracted project has no Git repository yet:

```bash
git init
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-SERVER-REPO.git
git fetch origin
```

Review the fetched branches. If `origin/main` already has commits, merge/rebase it before pushing and resolve conflicts deliberately:

```bash
git pull --rebase origin main
```

Then stage and push only after reviewing:

```bash
git add .
git status
git commit -m "Add Assignment 8 server API"
git push -u origin main
```

Do not use `git push --force` to overwrite an existing repository. The assignment asks for at least 8 notable server commits; make separate commits for meaningful milestones (configuration/security, database/indexes, JWT middleware, events CRUD, event joining, groups compatibility, products/donor compatibility, documentation/tests) rather than creating empty or artificial commits.

## Verification

Run:

```bash
npm run check
npm test
```

These checks validate JavaScript syntax and unit-level input validation. A full integration test requires your real MongoDB URI and Better Auth client/JWKS deployment; do not treat local syntax/unit checks as proof that production authentication or database operations are live.

## Troubleshooting

- **MongoDB selection timeout:** check the URI, database user password, and Atlas Network Access.
- **401 Invalid or expired token:** sign in again; confirm the JWT comes from `authClient.token()` and not the session cookie; check issuer/audience.
- **JWKS fetch error:** confirm `AUTH_JWKS_URL` is reachable from the API and points to the deployed client `/api/auth/jwks` endpoint.
- **CORS blocked:** add the exact client origin to `CORS_ORIGINS` (no trailing slash).
- **Protected legacy client actions return 401:** the uploaded client must attach its Bearer token to the relevant fetch requests.
- **Event date rejected:** send a valid ISO date-time that is strictly in the future.

### Rate-limiting note

A lightweight fixed-window limiter is included and emits rate-limit headers. Its counter is process-local, so it is a basic abuse-control layer rather than a shared quota across multiple server instances or serverless regions. If you scale horizontally or require strict production throttling, replace its in-memory map with a shared Redis-backed limiter.

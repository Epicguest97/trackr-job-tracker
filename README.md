# Trackr: Job Application Tracker

A full-stack MERN app for keeping a job search organised. Students and job seekers often apply to dozens of roles across job boards, referrals and career pages. Without a system, it's easy to lose track of where you applied, which stage each application is at, and when to follow up. Trackr keeps every application in one place, moves it through a simple pipeline (**Wishlist → Applied → Interview → Offer / Rejected**) and shows how the search is going overall.

![Dashboard](docs/screenshots/dashboard.jpg)

## Features

- **Accounts**: register and log in with email and password. Passwords are hashed with bcrypt and sessions use JWTs. A reload keeps you logged in, and an expired or tampered token logs you out.
- **Application CRUD**: track company, role, status, location, salary or stipend, job URL, applied date and free-text notes.
- **Pipeline dashboard**: counts per stage plus a **response rate** (the share of sent applications that got any reply). Click a stage tile to filter by it.
- **Quick status updates**: change a status straight from the list. Moving an item out of *Wishlist* fills in today's date as the applied date if none is set.
- **Search, sort and pagination**: debounced search across company, role and location, sorting (newest, oldest, company A–Z), and server-side pagination.
- **Validation on both sides**: the client validates for fast feedback, and the server (Zod) is the source of truth. Server field errors appear next to the matching inputs.
- **Error handling**: one consistent JSON error shape, friendly messages for network and server failures, a retry banner, and empty states.
- **Data isolation**: every query is scoped to the logged-in user, so other users' records return 404.

![Add application form](docs/screenshots/add-application.jpg)

## Tech stack

| Layer | Tech |
|---|---|
| Frontend | React 19, React Router 7, Vite, plain CSS |
| Backend | Node.js, Express 5, Mongoose 9, Zod 4 |
| Auth and security | JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `cors`, `express-rate-limit` |
| Database | MongoDB 8 |
| Testing | Node's built-in test runner (`node:test`), Supertest, `mongodb-memory-server` |
| Tooling | oxlint, Docker Compose (MongoDB) |

## Architecture

```
React (Vite, :5173)  ──/api/*──▶  Vite dev proxy  ──▶  Express API (:5050)  ──▶  MongoDB
   pages/ components/                                 routes → middleware → controllers → models
   api/client.js (fetch wrapper)                       (auth, Zod validation)    (Mongoose)
   context/AuthContext (session)                       errorHandler (one JSON error shape)
```

```
job-tracker/
├── client/                    React frontend
│   └── src/
│       ├── api/client.js      fetch wrapper: auth header, ApiError, global 401 handling
│       ├── context/           AuthContext: login/register/logout, session restore
│       ├── components/        ApplicationCard, ApplicationForm, StatsBar, Modal, ConfirmDialog, Field…
│       ├── pages/             AuthPage (login/register), DashboardPage
│       └── utils/             status labels, date helpers, useDebounce
├── server/                    Express API
│   ├── src/
│   │   ├── app.js             builds the Express app (kept separate from server.js so tests can import it)
│   │   ├── server.js          connects to MongoDB, starts listening, graceful shutdown
│   │   ├── config/            env loading, DB connection
│   │   ├── models/            User, Application (Mongoose schemas and indexes)
│   │   ├── validators/        Zod schemas for bodies and query strings
│   │   ├── middleware/        requireAuth, validate(schema), notFound/errorHandler
│   │   ├── controllers/       auth and application handlers
│   │   ├── routes/            route → middleware → controller wiring
│   │   └── utils/AppError.js  errors that are safe to show clients
│   ├── scripts/seed.js        demo data
│   └── tests/                 API integration tests
└── docker-compose.yml         local MongoDB
```

**Key design decisions**

- **Layered backend.** Routes only wire things together, validation lives in middleware, controllers hold the business logic, and models own persistence. Express 5 forwards rejected promises to the error handler, so controllers don't need `try/catch`.
- **One error path.** Anything thrown becomes `{ error: { message, details? } }`. Known errors (`AppError`, Mongoose cast and validation errors, duplicate keys, malformed JSON) map to 4xx. Anything else becomes a generic 500 and is logged on the server, so internals never leak to clients.
- **Ownership by query, not by check.** Each lookup is `findOne({ _id, user: req.user._id })`, so a missing or foreign record returns 404 and the API never reveals whether another user's record exists.
- **Vite proxy in development.** The browser only ever talks to its own origin, so the frontend needs no hard-coded API URL.

## API

All `/api/applications` routes require `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | `{ name, email, password }` → `{ user, token }` |
| POST | `/api/auth/login` | `{ email, password }` → `{ user, token }` |
| GET | `/api/auth/me` | current user |
| GET | `/api/applications` | query: `status`, `search`, `sort=newest\|oldest\|company`, `page`, `limit` (max 100) |
| GET | `/api/applications/stats` | `{ total, byStatus, responseRate }` |
| POST | `/api/applications` | create (`company`, `role` required) |
| GET | `/api/applications/:id` | get one |
| PATCH | `/api/applications/:id` | partial update (unknown fields are rejected) |
| DELETE | `/api/applications/:id` | delete (204) |

Errors look like this:

```json
{ "error": { "message": "Validation failed", "details": [{ "field": "role", "message": "Role is required" }] } }
```

## Setup and installation

**Prerequisites:** Node.js 20+ and either Docker or a local or Atlas MongoDB.

```bash
git clone <this-repo-url> && cd job-tracker

# 1. Start MongoDB (or point MONGO_URI at your own instance)
docker compose up -d

# 2. Backend
cd server
npm install
cp .env.example .env        # set JWT_SECRET to a long random string
npm run seed                # optional: demo account with sample data

# 3. Frontend
cd ../client
npm install
```

### Environment variables (`server/.env`)

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `5050` | Not 5000: macOS AirPlay Receiver uses port 5000 |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/job-tracker` | |
| `JWT_SECRET` | none | **required** in production |
| `JWT_EXPIRES_IN` | `7d` | |
| `CLIENT_ORIGIN` | `http://localhost:5173` | CORS allow-list |

## Running the application

Use two terminals:

```bash
cd server && npm run dev     # API on http://localhost:5050 (restarts on change)
cd client && npm run dev     # UI on  http://localhost:5173
```

Open http://localhost:5173 and register, or log in with the seeded demo account (`demo@trackr.dev` / `demo12345`).

## Testing

```bash
cd server && npm test        # 24 API integration tests; needs no running MongoDB
cd client && npm run lint && npm run build
```

The API tests start a throwaway in-memory MongoDB and cover:

- **Auth**: registration, password hashing, duplicate emails (case-insensitive), field-level validation errors, malformed JSON, identical 401s for a wrong password and an unknown email, missing, tampered and orphaned tokens.
- **CRUD**: defaults and trimming, required fields, enums, URL validation (including rejecting `javascript:` URLs), the server ignoring a client-supplied `user`, strict PATCH, 404 for malformed or missing IDs.
- **Ownership**: a second user can't read, update, delete or list the first user's data.
- **Listing**: status filter, case-insensitive search with regex characters escaped, sorting, pagination, invalid query params.
- **Stats**: per-status counts and the response-rate calculation.

The frontend was tested by hand against a real MongoDB: register and login validation, a wrong password, search, filters, sort, create with invalid then valid input, a quick status change (checking that the applied date auto-fills and the stats update), edit, delete with cancel and confirm, session restore on reload, and redirect to login with a tampered token.

### Bugs found and fixed during development

1. **Jest couldn't connect to MongoDB.** Every test failed with *"Missing required sub-document 'driver' in the client metadata"*, but the same connection worked in plain Node. Jest's per-file VM sandbox breaks the driver's handshake serialisation. I switched to Node's built-in `node:test`, which runs in the real Node environment and needs no extra dependency.
2. **The API was unreachable on macOS.** Requests to `localhost:5000` returned `403` from `AirTunes`: the macOS AirPlay Receiver owns port 5000. I changed the default port to 5050.
3. **XSS through the job URL.** `z.url()` accepts `javascript:` URLs, and the URL is rendered as a link. I restricted it to `http(s)` and added a regression test.
4. **Unfriendly validation messages.** A missing field returned Zod's generic *"expected string, received undefined"*. Required fields now say, for example, *"Role is required"*.
5. **Stale errors on the login form.** Field errors stayed visible while the user corrected the input. They now clear as you type, matching the application form.
6. **Out-of-order search results.** A slow response for an older search term could overwrite newer results. Each request now gets an ID and only the latest one updates state.

## Known limitations

- The JWT is stored in `localStorage`, which is simple but readable by any XSS. A production version would use an httpOnly cookie with CSRF protection and refresh tokens.
- There's no password reset or email verification.
- Search uses a case-insensitive regex, which is fine for a personal-sized dataset. A large dataset would need a MongoDB text or Atlas Search index.
- The rate limiter keeps counts in memory, so it doesn't share state across multiple server instances.
- There are no automated frontend tests (for example React Testing Library or Playwright). The UI was tested by hand as described above.
- Dates are stored as UTC days, so an applied date may show one day off for users far from UTC.

## AI development experience (Code0)

<!--
  TODO: fill this in yourself, from your own real use of the Code0 extension.
  The assessment asks for 3–5 activities: what you asked Code0, how it helped,
  what you independently verified, and the final outcome. Keep it honest; the
  reviewers say they'll check that you understand and can explain the code.
-->

| # | Task | How Code0 helped | What I verified myself | Outcome |
|---|---|---|---|---|
| 1 | _e.g. understanding the auth flow_ | | | |
| 2 | | | | |
| 3 | | | | |

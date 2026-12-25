# Trackr: Job Application Tracker

A full-stack MERN app for keeping a job search organised. Students and job seekers often apply to dozens of roles across job boards, referrals and career pages. Without a system, it's easy to lose track of where you applied, which stage each application is at, and when to follow up. Trackr keeps every application in one place, moves it through a simple pipeline (**Wishlist → Applied → Interview → Offer / Rejected**) and shows how the search is going overall.

![Dashboard](docs/screenshots/dashboard.jpg)

## Features

- **Accounts**: register and log in with email and password. Passwords are hashed with bcrypt and sessions use JWTs. A reload keeps you logged in, and an expired or tampered token logs you out.
- **Application CRUD**: track company, role, status, location, salary or stipend, job URL, applied date and free-text notes.
- **Pipeline dashboard**: counts per stage plus a **response rate** (the share of sent applications that got any reply). Click a stage tile to filter by it.
- **Follow-up dates**: record when to chase an application. A follow-up date can't be earlier than the date applied, and the server checks this as well as the form.
- **Quick status updates**: change a status straight from the list. The dropdown locks while the change saves, and rolls back with an error if the save fails. Moving an item out of *Wishlist* fills in today's date as the applied date if none is set.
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
cd server && npm test        # 30 API integration tests; needs no running MongoDB
cd client && npm run lint && npm run build
```

The API tests start a throwaway in-memory MongoDB and cover:

- **Auth**: registration, password hashing, duplicate emails (case-insensitive), field-level validation errors, malformed JSON, identical 401s for a wrong password and an unknown email, missing, tampered and orphaned tokens.
- **CRUD**: defaults and trimming, required fields, enums, URL validation (including rejecting `javascript:` URLs), the server ignoring a client-supplied `user`, strict PATCH, 404 for malformed or missing IDs.
- **Ownership**: a second user can't read, update, delete or list the first user's data.
- **Listing**: status filter, case-insensitive search with regex characters escaped, sorting, pagination, invalid query params.
- **Follow-up date**: storing and clearing it, rejecting a date before the applied date (the same day is allowed), and catching a PATCH that only moves the applied date.
- **Stats**: per-status counts and the response-rate calculation.

The frontend was tested by hand against a real MongoDB: register and login validation, a wrong password, search, filters, sort, create with invalid then valid input, a quick status change (checking that the applied date auto-fills and the stats update), edit, delete with cancel and confirm, session restore on reload, and redirect to login with a tampered token.

### Bugs found and fixed during development

1. **Jest couldn't connect to MongoDB.** Every test failed with *"Missing required sub-document 'driver' in the client metadata"*, but the same connection worked in plain Node. Jest's per-file VM sandbox breaks the driver's handshake serialisation. I switched to Node's built-in `node:test`, which runs in the real Node environment and needs no extra dependency.
2. **The API was unreachable on macOS.** Requests to `localhost:5000` returned `403` from `AirTunes`: the macOS AirPlay Receiver owns port 5000. I changed the default port to 5050.
3. **XSS through the job URL.** `z.url()` accepts `javascript:` URLs, and the URL is rendered as a link. I restricted it to `http(s)` and added a regression test.
4. **Unfriendly validation messages.** A missing field returned Zod's generic *"expected string, received undefined"*. Required fields now say, for example, *"Role is required"*.
5. **Stale errors on the login form.** Field errors stayed visible while the user corrected the input. They now clear as you type, matching the application form.
6. **Out-of-order search results.** A slow response for an older search term could overwrite newer results. Each request now gets an ID and only the latest one updates state.
7. **Clearing a date saved 1 Jan 1970.** Zod's `z.coerce.date()` ran before the `null` branch and turned `null` into the Unix epoch. Code0 found this while adding the follow-up date (see below), and `null` and `''` are now matched first.
8. **A server outage logged users out.** When the API was down, the session check on page load failed and the app deleted a perfectly valid token. Now only a 401 logs you out. Other failures show a "Can't restore your session" screen with Retry, and Vite's bare 502 in development shows "Cannot reach the server" instead of "Request failed (502)".

## Known limitations

- The JWT is stored in `localStorage`, which is simple but readable by any XSS. A production version would use an httpOnly cookie with CSRF protection and refresh tokens.
- There's no password reset or email verification.
- Search uses a case-insensitive regex, which is fine for a personal-sized dataset. A large dataset would need a MongoDB text or Atlas Search index.
- The rate limiter keeps counts in memory, so it doesn't share state across multiple server instances.
- There are no automated frontend tests (for example React Testing Library or Playwright). The UI was tested by hand as described above.
- Dates are stored as UTC days, so a date may show one day off for users far from UTC.
- If a PATCH moves an application out of Wishlist and explicitly sends `appliedDate: null`, the server still fills in today's date. Code0 pointed this out; I left it because the UI never sends that combination.
- Two PATCHes to the same record at the same moment can interleave, because the update reads and then saves. The UI stops one card from sending two status changes at once, but the API itself doesn't use optimistic locking.

## AI development experience (Code0)

I built the first version of the app, then used the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) for four tasks: understanding the code, writing a test, reviewing a page for bugs, and adding a feature from start to finish. Each change Code0 made is its own commit on `main`, merged from its `code0/*` branch. The task notes it wrote when each plan was approved are in [`.code0/tasks/`](.code0/tasks).

**How it works.** Code0 won't edit anything until it has written a plan and I've approved it in its panel. The plan lists the files it will touch, the risks, and the exact commands it's allowed to run (for example `npm --prefix server test`). It then works through the plan one task at a time and records what it ran as evidence.

| # | Task | How Code0 helped | What I verified myself | Outcome |
|---|---|---|---|---|
| 1 | **Understand the codebase**: "Explain how a `PATCH /api/applications/:id` request flows from route to database." | It traced all six layers with file and line references: middleware, `requireAuth`, Zod validation, the owner-scoped lookup, `save()` and the error handler. It also found two real quirks: the read-then-save update isn't atomic, and an explicit `appliedDate: null` is overwritten by the wishlist auto-fill. | I checked each step against the source and confirmed both quirks by reading `applicationController.js`. | No code change. Both quirks are now listed under *Known limitations*. |
| 2 | **Testing**: write a test that PATCH rejects `notes` longer than 2000 characters. | It followed the existing `node:test` and Supertest style without being told, and tested the boundary on both sides: 2001 characters fails, exactly 2000 passes. It also checked that a rejected update isn't saved. | I ran `npm test` (25/25 passing) and read the test to confirm that Zod, not Mongoose, is what rejects the request. | Commit `2f11a45`. |
| 3 | **Debugging and review**: "Find bugs or edge cases in `DashboardPage.jsx`." | It found one real bug: a failed status change showed an error that the follow-up reload wiped straight away. It also found five edge cases: the empty state showing during an outage, an extra request while typing, a flicker on Clear filters, rapid status changes landing out of order, and deleting an item that was already gone. It explained each one and noted what was already handled correctly. | I reviewed both diffs. In the browser, with the API stopped, I confirmed that a status change locks the dropdown, rolls back and keeps the error on screen. Lint and build pass. | Two plans and commits: `30ee4d5` (#1 and #2) and `5085e2b` (#3–#6). |
| 4 | **Feature development**: add a "Follow-up date" field on the backend and frontend. | Before planning, it asked two design questions: how much the field should do, and whether a follow-up may come before the applied date. It then added the model field, a cross-field check in a `pre('validate')` hook (with the reason: Mongoose only validates changed fields), Zod rules, the form and card UI, seed data and 5 tests. Its first test run **caught a bug of mine**: clearing a date saved 1 Jan 1970. It fixed that too and added a regression test. | I reviewed the diff and ran `npm test` (30/30). In the browser I confirmed the date shows on the card, the form rejects a follow-up before the applied date, and clearing the date removes it. | Commit `a054f2b`. |

**What worked well**

- **Plan first, then code.** Each change came with a plan listing scope, risks and checks before any file changed. That made the diffs easy to review and kept the changes small.
- **It read the code first.** It found the existing patterns (test style, `toDateInput`, the error handler mapping errors onto form fields) and reused them instead of inventing new ones.
- **It was honest about what it hadn't checked.** Every summary said what it ran, what passed, and what still needed testing in a browser.
- **It found bugs I'd missed**, including the 1970 date bug in my own code.

**What it lacked or could do better**

- **Testing stopped at the terminal.** Code0 could only run lint, build and the API tests, so it never checked a UI change in a browser. Every summary ended with "not tried in a browser yet", and I did those checks myself. That's also how I found the session-logout bug, which had nothing to do with Code0's changes (see bug 8 above).
- **The plan step slows down tiny fixes.** For a two-line fix, its first edit attempt was blocked and it had to write and submit a plan before it could try again. That's right for features but heavy for a one-liner.
- **Its notes end up in the repo.** Approving a plan creates a `.code0/` folder, and "commit everything" committed it. I kept it here because it records what Code0 did, but it should probably be ignored by git by default.
- **Its scope is narrow.** It ran only the commands each plan allowed, so things like starting the dev servers or a database for an end-to-end check had to happen outside Code0.

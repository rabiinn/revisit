# Revisit

**A study planner that remembers what you learned, so you don't forget it before the exam.**

Plan what to study, tick it off, and log the topics you covered. Revisit then schedules each topic for review using **FSRS**, a modern spaced repetition algorithm, and brings it back just before you're likely to forget it.

 **Live demo:** coming soon

**Demo login:** `demo@revisit.com` / `demo-password-123`

---

## Why

During a semester with several subjects, it's easy to study something once and never look at it again. Even if you do review, it's often too late: cramming the night before an exam is stressful and ineffective. As someone in tech industry you have to keep learning new things, and you can't afford to forget what you already know.

Revisit is built around two ideas from learning research:

- **Spaced repetition:** reviewing a topic at increasing intervals keeps it in memory with far less effort than cramming.
- **Active recall:** answering from memory before checking strengthens it more than re-reading.

## Features

- **Study tasks:** plan what you'll study, with an optional subject and time estimate.
- **Topic logging:** when you finish a task, log the topics you covered, how confident you feel, and a note to your future self.
- **Scheduling with FSRS-7:** each topic gets its own memory model. A suggested first review date is shown before you save, and you can move it.
- **Due for recall:** the Today page shows everything due or overdue.
- **Recall sessions:** answer each due topic from memory, check against your note, then rate it (Forgot, Hard, Good, Easy). Each button shows the interval FSRS will schedule.
- **Topics overview:** everything you've studied, filtered by subject, with your current chance of remembering each topic and its next review date.

## How it works

```text
Plan a task → finish it and log topics → FSRS schedules the first review
     ↑                                                ↓
     └──── rate your recall ← recall session ← topic becomes due
```

Each rating updates the topic's stability and difficulty, so topics you find hard come back sooner, and topics you know well come back less often.

## Tech stack

| Area | Technologies |
|---|---|
| Frontend | React, TypeScript, TanStack Router, TanStack Query, Tailwind CSS, Zod, Vite |
| Backend | Node.js, Express 5, TypeScript, Zod |
| Database | PostgreSQL 18, Drizzle ORM and migrations |
| Scheduling | [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) (FSRS-7) |
| Auth | Argon2id password hashing, JWT in an `httpOnly` cookie |
| Testing | Vitest, Supertest, integration tests against a real Postgres |
| Tooling | Docker Compose, GitHub Actions, ESLint |

## Architecture

```mermaid
flowchart LR
  Browser["React app<br/>TanStack Router + Query"] -->|/api, cookie auth| API["Express API"]
  API --> Routes["Routes → Controllers → Services"]
  Routes --> Scheduling["Scheduling adapter<br/>(only place that uses ts-fsrs)"]
  Routes --> DB[("PostgreSQL<br/>via Drizzle")]
```

The backend follows a three-layer structure in feature modules (`auth`, `tasks`, `topics`, `subjects`, `scheduling`): **routes** connect URLs and middleware, **controllers** handle HTTP, and **services** contain the business logic and queries.

## Engineering decisions

- **FSRS behind an adapter.** Only `lib/scheduling.ts` imports ts-fsrs. Services work with Revisit's own terms, so the algorithm can be upgraded or replaced in one file.
- **Confidence becomes the first rating.** Finishing a task counts as a topic's first review (Shaky → Hard, Okay → Good, Solid → Easy). The first suggested review is capped at 7 days, because confidence right after studying is often higher than it should be.
- **Whole-day scheduling.** Topics are due at midnight UTC, so the "due today" list stays stable throughout the day.
- **A complete review log.** Each review stores the memory state from before the rating, so history can be audited, undone, or used to train FSRS's parameters later.
- **Safe concurrent reviews.** Rating a topic locks its row (`SELECT … FOR UPDATE`), so two simultaneous reviews can't overwrite each other.
- **Security.** Argon2id with OWASP's recommended settings and automatic rehashing, rate-limited auth routes, identical errors for unknown emails and wrong passwords, protection against open redirects, and 404 (not 403) for other users' data.
- **Validation on both sides.** Zod checks forms in the browser for quick feedback, and every request again on the server.
- **Integration tests against a real database.** Tests run against a separate Postgres that refuses to start unless its name ends in `_test`, with tables emptied before each test.

## Getting started

### Prerequisites

- Node.js 26 or newer (the project uses the version in `.nvmrc`)
- Docker

### 1. Start the databases

```bash
docker compose up -d
```

This starts a development database on port `5433` and a test database, kept in memory, on port `5434`.

### 2. Set up the backend

```bash
cd backend
cp .env.example .env.development   
npm install
npm run db:migrate
npm run db:seed                    # optional: demo account with study history
npm run dev
```

The API runs on `http://localhost:3000`.

### 3. Set up the frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. In development, Vite forwards `/api` requests to the backend.

## Scripts

Backend scripts, run from `backend/`:

| Script | What it does |
|---|---|
| `npm run dev` | Starts the API and restarts it on changes |
| `npm test` | Runs all unit and integration tests |
| `npm run test:unit` | Runs only the unit tests, without a database |
| `npm run lint` / `npm run typecheck` | Lints and type-checks the code |
| `npm run db:migrate` | Applies database migrations |
| `npm run db:seed` | Resets the dev database to the demo data |
| `npm run db:fresh` | Recreates the dev database, migrates, and seeds it |
| `npm run db:studio` | Opens Drizzle Studio to browse the data |

## Testing

```bash
cd backend
npm test
```

- **Unit tests** check the scheduling adapter: ordering of ratings, whole-day due dates, the first-review limit, and that each rating button's interval matches what is actually scheduled.
- **Integration tests** send real HTTP requests through the whole app to a real Postgres, covering auth, ownership, validation, and scheduling.

CI runs linting, type checks, and all tests for every pull request, and `main` only accepts changes that pass.

## Project structure

```text
revisit/
├── backend/
│   ├── src/
│   │   ├── db/            # Drizzle schema and client
│   │   ├── lib/           # Scheduling adapter, passwords, sessions, errors
│   │   ├── middleware/    # Auth, validation, error handling
│   │   └── modules/       # auth, tasks, topics, subjects, scheduling
│   ├── drizzle/           # Migrations
│   ├── scripts/           # Seed script
│   └── tests/             # Unit and integration tests
├── frontend/
│   └── src/
│       ├── components/    # Shared UI, such as Button and Input
│       ├── features/      # API hooks and components per feature
│       ├── lib/           # API client, query client
│       └── routes/        # File-based routes
├── docker-compose.yml
└── .github/workflows/     # CI

```


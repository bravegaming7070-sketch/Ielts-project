# LexiBand IELTS Platform

Full-stack computer-based IELTS preparation and practice platform featuring four-skill mock exams (**Reading**, **Listening**, **Writing**, **Speaking**), automated IELTS Examiner grading powered by Google Gemini, band score calculators, flashcards, study tools, progress analytics, test comments, and an admin content/PDF-extraction studio.

## Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
- [NPM Scripts](#npm-scripts)
- [Environment Variables](#environment-variables)
- [API Endpoints](#api-endpoints)
- [Database Collections](#database-collections)
- [Frontend Routes](#frontend-routes)
- [Known Limitations & Security Notes](#known-limitations--security-notes)

## Features

- **Four-Skill Practice Exams**
  - **Reading** (`tfng`, `mcq`, `gap`, `matching` question types, split-pane exam UI, timer, flagging, category breakdown, AI diagnostic feedback)
  - **Listening** (transcript-based playback via browser `speechSynthesis`, part switching, instant scoring, AI distractor/trap diagnostics)
  - **Writing** (Academic Task 1 with chart data, General Training Task 1, Task 2 Essays, live word count, model answers, AI rubric grading on TA/TR, CC, LR, GRA)
  - **Speaking** (Parts 1, 2 cue card, and 3 simulator with browser `MediaRecorder` audio capture, `speechSynthesis` examiner prompts, transcript evaluation)
- **AI Evaluation Pipeline**
  - Uses `@google/genai` (`ai.interactions.create`) with structured JSON schemas and IELTS examiner calibration prompts
  - Primary + fallback Gemini model support (`GEMINI_MODEL` / `GEMINI_FALLBACK_MODEL`) for free-tier rate-limit resilience
  - Truncated JSON recovery helper for large PDF extractions
  - Asynchronous job queue via **BullMQ + Redis** with real-time **SSE** progress streaming (`/api/evaluations/jobs/:jobId/stream`) and automatic polling fallback
  - Graceful synchronous fallback when Redis is offline
- **Auth & Security**
  - DB-backed JWT access/refresh token pairs with SHA-256 hashed digests stored in MongoDB (`Session` collection) and automatic 5-minute rolling rotation
  - Frontend uses `HttpOnly; SameSite=Lax` cookies (`credentials: 'include'`); backend also accepts `Authorization: Bearer` / `X-Refresh-Token` headers for non-browser API clients
  - Password hashing with `crypto.scryptSync` + timing-safe verification
  - Per-IP sliding-window rate limiting, MongoDB operator-injection / prototype-pollution key rejection, and AES-256-GCM encryption for stored SMTP passwords
  - Per-account submission quota enforcement (`FREE_SUBMISSIONS_PER_TEST`)
- **Study Tools & Analytics**
  - Overall, Listening, Reading (Academic & General), Writing, and Speaking band score calculators with official rounding and CEFR mapping
  - Flashcards studio with default seeded decks and authenticated user-created decks
  - Writing & Speaking tools: Writing Evaluator, Grammar & Academic Text Improver, Academic Paraphrase Lab, Dictation & Shadowing Studio
  - Daily IELTS Sprint Challenge and Progress history page
  - Per-test discussion comments
- **Admin Console**
  - Create, edit, and delete Reading, Listening, Writing, and Speaking modules
  - AI-powered PDF-to-test extraction (`POST /api/admin/extract-pdf`, up to 8 MB upload / 12 MB JSON payload)
  - Database-backed SMTP configuration & live test email verification via Nodemailer

## Architecture

```mermaid
flowchart LR
  UI["React 19 + Vite Frontend<br/>(:5173, proxies /api)"] --> API["Node.js HTTP API<br/>backend/src/server.mjs (:8787)"]
  API --> DB[("MongoDB via Mongoose<br/>(seed fallback if offline)")]
  API --> Q["Redis + BullMQ Queue<br/>(sync fallback if offline)"]
  Q --> W["AI Evaluation Worker<br/>aiEvaluationWorker.mjs"]
  W --> AI["Google Gemini API<br/>(@google/genai)"]
  API -. "sync fallback / PDF extract" .-> AI
  W --> DB
  API --> SMTP["SMTP Server<br/>(Nodemailer)"]
```

- **Database Fallback**: If MongoDB is offline, public test listing (`/api/tests`) and workspace deck loading (`/api/workspace`) fall back to `backend/src/seed/defaultBank.json`. Auth, persistence, and quotas require MongoDB.
- **Queue Fallback**: If Redis is offline, `POST /api/evaluate` executes Gemini evaluation synchronously instead of enqueuing a BullMQ job.
- **Worker Modes**: In `npm run dev`, `scripts/dev.mjs` sets `EMBEDDED_WORKER=false` and spawns the worker as a separate process. Running `npm run server` alone runs an embedded worker inside the API process by default.

## Tech Stack

- **Frontend**: React 19, TypeScript 5.8, Vite 6, React Router 7, `lucide-react`, custom CSS design tokens (`tokens.css`, `exam.css`)
- **Backend**: Node.js native `node:http` & `node:crypto` (ESM `.mjs`, zero Express/Fastify framework), Mongoose 9, BullMQ 6, `ioredis`, `@google/genai`, Nodemailer 10, `dotenv`
- **Build Override**: `rollup` is overridden to `npm:@rollup/wasm-node@^4.71.1` in `package.json`

## Project Structure

```text
Ielts-project/
├── .dockerignore                       # Excludes node_modules, frontend, and .env from worker image
├── .env.example                        # Environment variable template
├── Dockerfile.worker                   # Node 22 Alpine image for AI & email BullMQ worker
├── docker-compose.yml                  # Persistent Redis (127.0.0.1:6380) + worker containers
├── package.json                        # Root scripts & dependencies
├── tsconfig.json                       # TypeScript config (frontend/src)
├── vite.config.ts                      # Vite config (root=frontend, /api proxy)
├── scripts/
│   └── dev.mjs                         # Probes Mongo/Redis, optionally starts Docker Redis, spawns API + worker + Vite
├── backend/src/
│   ├── server.mjs                      # HTTP server bootstrap, DB connect/seed retry, optional embedded worker
│   ├── config/
│   │   ├── database.mjs                # TCP probe + Mongoose connection manager
│   │   ├── envConfig.mjs               # Centralized .env parsing & defaults
│   │   └── redisConfig.mjs             # ioredis options, single-shot probe, throttled logger
│   ├── routes/
│   │   └── apiRoutes.mjs               # Manual URL/regex router & CORS/origin guard
│   ├── controllers/
│   │   ├── adminSmtpController.mjs     # Admin SMTP get/update/test handlers
│   │   ├── authController.mjs          # Login, register, refresh, me, logout
│   │   ├── evaluationController.mjs    # /api/health, /api/evaluate, job polling & SSE stream
│   │   ├── testBankController.mjs      # Practice test CRUD & AI PDF extraction
│   │   ├── testCommentController.mjs   # Per-test comments CRUD
│   │   └── workspaceController.mjs     # Workspace hydration, learner update, attempts, flashcards
│   ├── models/
│   │   ├── evaluationSchemas.mjs       # Gemini JSON response schemas & request builders
│   │   ├── ieltsPromptsModel.mjs       # Examiner persona, band descriptors & few-shot calibration
│   │   ├── pdfExtractSchemas.mjs       # PDF-to-test extraction schemas & normalizers
│   │   └── db/                         # Mongoose schemas (8 collections)
│   │       ├── FlashcardDeckModel.mjs
│   │       ├── LearnerProfileModel.mjs
│   │       ├── PracticeTestModel.mjs
│   │       ├── SessionModel.mjs
│   │       ├── SmtpConfigModel.mjs
│   │       ├── SubmissionUsageModel.mjs
│   │       ├── TestAttemptModel.mjs
│   │       └── TestCommentModel.mjs
│   ├── services/
│   │   ├── emailService.mjs            # SMTP resolver (smtpconfigs -> .env), BullMQ email queue & worker
│   │   ├── evaluationQueueService.mjs  # BullMQ queue/events, dedup window, server evaluation persistence
│   │   ├── geminiEvaluatorService.mjs  # Gemini Interactions API client, fallback & JSON repair
│   │   └── submissionQuotaService.mjs  # Atomic per-test free submission quota claims
│   ├── workers/
│   │   └── aiEvaluationWorker.mjs      # BullMQ worker (embedded or standalone CLI)
│   ├── seed/
│   │   ├── defaultBank.json            # Default tests (4 R, 3 L, 8 W, 2 S) & 3 flashcard decks
│   │   ├── seedAdmin.mjs               # Upserts admin account from env credentials
│   │   └── seedDatabase.mjs            # Idempotent bulkWrite seeder
│   └── utils/
│       ├── authHelpers.mjs             # scrypt hashing, HS256 JWT, DB session rotation, cookies
│       ├── httpHelpers.mjs             # CORS/security headers, cookie parser, safe JSON body reader
│       └── securityHelpers.mjs         # Rate limiter, Mongo-key sanitizer, SSRF guard, AES-256-GCM
└── frontend/
    ├── index.html
    └── src/
        ├── main.tsx                    # React root entry
        ├── App.tsx                     # Router & layout shell
        ├── controllers/
        │   ├── AppController.tsx       # Global React context (auth, tests, decks, attempts, modals)
        │   ├── evaluationApiClient.ts  # /api/health, /api/evaluate, SSE + polling client
        │   └── workspaceApiClient.ts   # Auth/refresh interceptor & REST API wrappers
        ├── models/
        │   ├── ielts.types.ts          # Shared TypeScript interfaces
        │   ├── bandScoringModel.ts     # Official conversion tables, rounding & CEFR helper
        │   ├── testsModel.ts           # Built-in frontend fallback tests
        │   ├── expandedTestsModel.ts   # Additional frontend fallback tests
        │   ├── flashcardsModel.ts      # Built-in fallback flashcard decks
        │   └── toolsCatalogModel.ts    # Tools catalog, dictation & daily challenge items
        ├── styles/
        │   ├── tokens.css              # Design system tokens & layout styles
        │   └── exam.css                # Distraction-free exam mode styles
        └── views/
            ├── components/             # Navbar, Footer, GlobalModals, AdminModuleModal, AdminSmtpModal, AiDiagnosticPanel, BrandLogo, ExamSessionTopBar, TestCommentsSection
            └── pages/                  # HomePage, IeltsHubPage, ReadingTestPage, ListeningTestPage, WritingTestPage, SpeakingTestPage, CalculatorsPage, FlashcardsPage, ToolsPage, DailyChallengePage, ProgressPage
```

## Prerequisites

- **Node.js** 20+ (uses native `node:http`, `node:crypto`, `crypto.randomUUID()`, ES modules)
- **MongoDB** 6+ (local service or MongoDB Atlas URI) — required for authentication, saving attempts/flashcards, comments, and admin CRUD
- **Redis** 6+ (optional; start via `docker compose up -d` to run the persistent `lexiband-redis` container on `127.0.0.1:6380`) — enables the BullMQ AI evaluation & email queues
- **Google Gemini API Key** (optional) — enables live AI evaluation and PDF test extraction; without it, `/api/evaluate` returns `status: "unconfigured"` and the UI uses local rubric scoring

## Getting Started

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Create `.env` from template**

   ```bash
   cp .env.example .env
   ```

   Configure at minimum:
   - `GEMINI_API_KEY` (for AI grading and PDF extraction)
   - `MONGODB_URI` / `MONGODB_DB_NAME`
   - `AUTH_SECRET`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (strong random secrets)
   - `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD` (before seeding an admin user)

3. **Seed the database (optional when `MONGODB_AUTO_SEED=true`)**

   ```bash
   npm run seed
   npm run seed:admin
   ```

4. **Start Redis & Background Worker (Docker Compose)**

   ```bash
   docker compose up -d --build
   ```

   Runs both `lexiband-redis` (on `127.0.0.1:6380`, `appendonly yes`, `noeviction`, volume `lexiband-redis-data`) and `lexiband-worker` (consuming `lexiband-ai-evaluation` and `lexiband-email`) in the background with `restart: unless-stopped`. Use `DOCKER_MONGODB_URI` in `.env` if connecting to MongoDB Atlas instead of host `27017`. When `lexiband-worker` is running, `npm run dev` automatically skips spawning a duplicate local worker. Check status with `docker compose ps`; view worker logs with `docker compose logs -f worker`; stop with `docker compose down`.

5. **Start the full development stack**

   ```bash
   npm run dev
   ```

   This probes MongoDB and Redis (attempting `docker start lexiband-redis` if Redis is local and offline), then launches:
   - API server at `http://127.0.0.1:8787`
   - Standalone BullMQ AI evaluation worker
   - Vite frontend dev server at `http://localhost:5173` (proxying `/api` to the API server)

5. **Build for production**

   ```bash
   npm run build
   npm run preview
   ```

## NPM Scripts

| Script | Command | Description |
| --- | --- | --- |
| `npm run dev` | `node scripts/dev.mjs` | Runs API (`EMBEDDED_WORKER=false`), standalone worker, and Vite dev server |
| `npm run dev:client` | `vite` | Runs only the frontend dev server |
| `npm run server` | `node backend/src/server.mjs` | Runs only the API server (with embedded worker if `EMBEDDED_WORKER=true`) |
| `npm run worker` | `node backend/src/workers/aiEvaluationWorker.mjs` | Runs the standalone BullMQ AI evaluation worker |
| `npm run seed` | `node backend/src/seed/seedDatabase.mjs` | Idempotently seeds default tests and flashcard decks into MongoDB |
| `npm run seed:admin` | `node backend/src/seed/seedAdmin.mjs` | Upserts the admin user from `ADMIN_SEED_EMAIL` / `ADMIN_SEED_PASSWORD` |
| `npm run build` | `tsc -b && vite build` | Type-checks `frontend/src` and builds static assets into `dist/` |
| `npm run preview` | `vite preview` | Previews the production frontend build locally |

## Environment Variables

All variables are loaded from `.env` by `backend/src/config/envConfig.mjs`.

| Group | Variables |
| --- | --- |
| **AI / Gemini** | `AI_PROVIDER`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`, `AI_FREE_TIER_MODE`, `AI_TEMPERATURE`, `AI_TOP_P`, `AI_MAX_OUTPUT_TOKENS`, `AI_SEED`, `AI_THINKING_LEVEL`, `AI_STORE_INTERACTIONS` |
| **IELTS Calibration** | `IELTS_DEFAULT_VARIANT`, `IELTS_BAND_PRECISION`, `IELTS_STRICT_EXAMINER_MODE`, `IELTS_INCLUDE_FEW_SHOT_EXAMPLES` |
| **Server & Security** | `API_HOST`, `API_PORT`, `CLIENT_ORIGIN`, `REQUEST_TIMEOUT_MS`, `MAX_PAYLOAD_BYTES`, `NODE_ENV` (enables `Secure` auth cookies when set to `production`) |
| **MongoDB** | `MONGODB_URI`, `MONGODB_DB_NAME`, `MONGODB_CONNECT_TIMEOUT_MS`, `MONGODB_AUTO_SEED` |
| **Auth & Admin** | `AUTH_SECRET`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_TTL_MS`, `JWT_REFRESH_TTL_MS`, `TOKEN_ROTATE_INTERVAL_MS`, `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD`, `VITE_FIREBASE_*` (optional `FIREBASE_PROJECT_ID` override) |
| **Redis & Queue** | `REDIS_URL`, `QUEUE_NAME`, `QUEUE_CONCURRENCY`, `QUEUE_RATE_MAX`, `QUEUE_RATE_DURATION_MS`, `QUEUE_MAX_ATTEMPTS`, `QUEUE_MAX_DEPTH`, `QUEUE_JOB_TTL_MS`, `EMBEDDED_WORKER` (defaults to `true` in `server.mjs`), `FREE_SUBMISSIONS_PER_TEST` |
| **SMTP** | `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM_EMAIL`, `SMTP_FROM_NAME`, `EMAIL_QUEUE_NAME`, `EMAIL_QUEUE_CONCURRENCY`, `EMAIL_RATE_MAX`, `EMAIL_RATE_DURATION_MS`, `EMAIL_MAX_ATTEMPTS`, `EMAIL_QUEUE_MAX_DEPTH` |

## API Endpoints

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns service health and whether Gemini is configured |
| `POST` | `/api/auth/register` | Public | Creates a learner account and opens a DB-backed session |
| `POST` | `/api/auth/google` | Public | Verifies Firebase Google ID token, links/creates user, opens DB session |
| `POST` | `/api/auth/login` | Public | Authenticates and issues JWT access/refresh tokens + cookies |
| `POST` | `/api/auth/refresh` | Public (refresh token) | Rotates session token pair in MongoDB |
| `POST` | `/api/auth/logout` | Public | Revokes active session and clears auth cookies |
| `POST` | `/api/auth/forgot-password` | Public | Queues an 8-char password reset code via Redis email queue |
| `POST` | `/api/auth/reset-password` | Public | Verifies reset code, updates password, revokes active sessions |
| `GET` | `/api/auth/me` | Auth | Returns current authenticated learner (transparently rotates if due) |
| `POST` | `/api/evaluate` | Auth | Enqueues AI evaluation job (`202`) or runs synchronously if Redis is offline (`200`) |
| `POST` | `/api/evaluations/email-report` | Auth | Queues saved test/band report email via Redis email queue |
| `GET` | `/api/evaluations/jobs/:jobId` | Auth (owner) | Polls BullMQ evaluation job status/result |
| `GET` | `/api/evaluations/jobs/:jobId/stream` | Auth (owner) | SSE stream for evaluation job progress and completion |
| `GET` | `/api/tests` | Public | Lists all practice tests (MongoDB or `defaultBank.json` fallback) |
| `POST` | `/api/tests` | Admin | Creates a new practice test item |
| `PUT` | `/api/tests/:skill/:testId` | Admin | Updates an existing practice test item |
| `DELETE` | `/api/tests/:skill/:testId` | Admin | Deletes a practice test item |
| `POST` | `/api/admin/extract-pdf` | Admin | Extracts a structured IELTS test from a base64 PDF using Gemini |
| `GET` | `/api/tests/:skill/:testId/comments` | Public | Lists up to 100 comments for a test |
| `POST` | `/api/tests/:skill/:testId/comments` | Auth | Creates a comment on a test |
| `DELETE` | `/api/tests/:skill/:testId/comments/:commentId` | Auth (owner/admin) | Deletes a comment |
| `GET` | `/api/admin/smtp` | Admin | Returns active SMTP configuration (password masked) |
| `PUT` | `/api/admin/smtp` | Admin | Saves SMTP configuration (password AES-256-GCM encrypted) |
| `POST` | `/api/admin/smtp/test` | Admin | Verifies SMTP handshake (no recipient) or queues test email (`202`) |
| `GET` | `/api/admin/email/jobs/:jobId` | Admin | Polls Redis email queue job delivery status or worker error |
| `GET` | `/api/workspace` | Optional Auth | Returns default decks, plus attempts/custom decks/quota usage when signed in |
| `PUT` | `/api/learner` | Auth | Updates authenticated learner `name` and `targetBand` |
| `POST` | `/api/attempts` | Auth | Saves a test attempt (enforces per-test submission quota) |
| `POST` | `/api/flashcards/cards` | Auth | Adds a card to an existing user deck or creates a new deck |
| `DELETE` | `/api/flashcards/:deckId/cards/:cardId` | Auth (owner) | Removes a card from a user-owned flashcard deck |

## Database Collections

Defined under `backend/src/models/db/`:

- `LearnerProfile` — user accounts (`email`, `name`, `role: user|admin`, `passwordHash`, `targetBand`, `isPro`)
- `Session` — active sessions with password fingerprint, hashed access/refresh tokens, TTL index on `refreshExpiresAt`
- `PracticeTest` — seeded and admin-created Reading, Listening, Writing, and Speaking items
- `TestAttempt` — recorded learner test results, category breakdowns, and saved AI evaluations
- `SubmissionUsage` — atomic per-`(learnerEmail, skill, testId)` quota tracking
- `FlashcardDeck` — default (`learnerEmail: 'default'`) and user-created flashcard decks
- `TestComment` — discussion comments indexed by `(skill, testId, createdAt)`
- `SmtpConfig` — encrypted SMTP transport configuration

## Frontend Routes

| Path | Page | Mode |
| --- | --- | --- |
| `/` | `HomePage` | Standard |
| `/ielts`, `/ielts/:skill` | `IeltsHubPage` | Standard |
| `/test/reading/:testId` | `ReadingTestPage` | Exam (no navbar/footer) |
| `/test/listening/:testId` | `ListeningTestPage` | Exam |
| `/test/writing/:testId` | `WritingTestPage` | Exam |
| `/test/speaking/:testId` | `SpeakingTestPage` | Exam |
| `/calculators`, `/calculators/:type` | `CalculatorsPage` | Standard |
| `/flashcards` | `FlashcardsPage` | Standard |
| `/tools`, `/tools/:toolId` | `ToolsPage` | Standard |
| `/daily-challenge` | `DailyChallengePage` | Standard |
| `/progress` | `ProgressPage` | Standard |

## Known Limitations & Security Notes

- **Secrets configuration**: Always set `AUTH_SECRET`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `ADMIN_SEED_EMAIL`, and `ADMIN_SEED_PASSWORD` explicitly in `.env`. In `production` (`NODE_ENV=production`), startup fails if `AUTH_SECRET` is unset; in development, an ephemeral dev secret is generated and shared for JWT signing (tokens invalidate on restart). `npm run seed:admin` requires `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD`.
- **No automated test suite or linter**: The repository currently has no unit/integration tests, ESLint/Prettier config, or CI pipeline. Run `npm run build` to verify frontend TypeScript compilation and Vite bundling.
- **Production cookie flag**: Set `NODE_ENV=production` when serving over HTTPS so auth cookies include the `Secure` attribute.
- **Rate limiter scope**: `consumeRateLimit` uses an in-memory `Map`, which only enforces limits per single Node process.

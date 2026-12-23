# PulseOps

PulseOps monitors public websites and APIs, records how they respond, and alerts you when an endpoint goes down or recovers. It gives a small team one place to see what failed, when it started, and how long the outage lasted.

## Project brief

Create an account and add a public HTTP endpoint with an expected status code, timeout, and check interval. The dashboard shows service health, check volume, uptime, response time, and recent incidents. The Monitors screen lets you edit, pause, resume, or delete checks. Settings includes notification history and the shareable status page.

PulseOps treats three consecutive failed checks as an outage. It keeps checking and closes the incident after the first successful response. Downtime measures the time from incident creation to recovery. The public page shares service names, health, uptime, and incident history. Use a display name and service labels you are comfortable making public.

## Architecture

```mermaid
flowchart LR
    Browser["React dashboard and public status page"] --> API["Express REST API"]
    API --> DB[("PostgreSQL / Prisma")]
    API --> Queue[("Redis / BullMQ")]
    Queue --> Worker["Node.js monitoring worker"]
    Worker --> Endpoint["Public HTTP endpoint"]
    Worker --> DB
    Worker --> SMTP["SMTP delivery / Nodemailer"]
```

- **Frontend** uses React, TypeScript, Tailwind CSS, React Router, Axios, and Recharts.
- **API** uses Express, Zod validation, JWT authentication, and bcrypt password hashing.
- **Worker** uses BullMQ and Redis to run checks outside the API request lifecycle. Checks validate resolved addresses when connecting, validate redirect destinations, and share a deadline across redirects.
- **Database** stores ownership, check history, incidents, and notification delivery status through Prisma and PostgreSQL.

| Model | What it stores |
| --- | --- |
| `User` | Account identity, password hash, and unique public status slug |
| `Monitor` | Endpoint configuration, current health, failure count, and latest readings |
| `CheckResult` | Per-check timestamps, HTTP status, timing, and outcome |
| `Incident` | Detection time, recovery time, duration, and failure details |
| `Notification` | Alert text, read status, optional incident reference, and email delivery status |

A user owns monitors, incidents, and notifications. A monitor has many check results and incidents. Check results are indexed by monitor and timestamp. Incident and notification history is indexed by account and date.

## Run locally with Docker Compose

Install Docker with Compose. From the project root, create `.env` from `.env.example` if you need one, set a random `JWT_SECRET`, and configure SMTP if you want email delivery.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
docker compose up --build
```

Open the dashboard at **http://localhost:5173**, API health at **http://localhost:4000/health**, and Swagger UI at **http://localhost:4000/api/docs**. Compose starts PostgreSQL and Redis, runs Prisma migrations in the API container, then starts the monitoring worker.

| Environment variables | Purpose |
| --- | --- |
| `APP_URL`, `API_URL`, `API_PORT` | Browser origin, API base URL, and listening port |
| `DATABASE_URL`, `POSTGRES_*` | Database connection and Compose database setup |
| `REDIS_URL` | BullMQ connection |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Session signing and expiry |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Optional email delivery |

Leave `SMTP_HOST` blank to run with in-app notifications only. Keep the local `.env` out of version control.

### Run the processes directly

Use Node.js 22, PostgreSQL, and Redis. After configuring the root `.env`, supply `DATABASE_URL` to the Prisma CLI in the backend terminal, for example through that terminal's environment.

```powershell
npm ci --prefix backend
npm ci --prefix frontend
npm run prisma:generate --prefix backend
npm run prisma:deploy --prefix backend
```

Run each command in its own terminal.

```powershell
npm run dev --prefix backend
npm run dev:worker --prefix backend
npm run dev --prefix frontend
```

## API

Swagger UI provides interactive requests and bearer authentication. The OpenAPI JSON is served at `/api/docs.json`. Signed-in routes accept `Authorization: Bearer <token>`.

| Area | Routes |
| --- | --- |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| Monitors | List and create at `/api/monitors`. Read, update, or delete at `/api/monitors/:id`. Use `/pause`, `/resume`, or `/checks` on an individual monitor. |
| Analytics | `GET /api/analytics/overview`, `/uptime`, and `/response-time` |
| Incidents | `GET /api/incidents`, `GET /api/incidents/:id` |
| Notifications | `GET /api/notifications`, `PATCH /api/notifications/:id/read` |
| Public | `GET /api/public/status/:slug`, no sign-in required |

The uptime cards average each checked monitor's rolling result over its latest 1,000 checks. The charts default to 24 hours. The uptime series groups checks by hour, and response times are grouped into 15-minute averages.

## Test and demonstrate

```powershell
npm run build --prefix backend
npm test --prefix backend
npm run build --prefix frontend
```

Jest and Supertest cover API authentication, monitor ownership and scheduling calls, analytics isolation, URL validation, incident detection, recovery, and alert triggering. The test suite mocks PostgreSQL, BullMQ, and SMTP. For a live demo, add a public endpoint you control, switch it from the expected status to an error, wait for three failed checks, then restore it. Compare the incident timeline in the dashboard and on the public page.

## Deployment and follow-up

Deploy the frontend, API, and worker as separate services with PostgreSQL and Redis. Apply migrations before starting the worker. Set the deployed frontend origin in `APP_URL` and the deployed API origin in `API_URL`. If the frontend is hosted separately from the API, set `VITE_API_URL` at build time or proxy `/api` through the frontend. Configure SMTP credentials through your host's secret store.

The next production improvements are database-enforced incident deduplication under concurrent checks, recoverable email delivery, and retention or aggregation for long-running check histories. Screenshots and a deployed demo are pending a live stack run.

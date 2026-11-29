# Lomi — Personal OS

Lomi is a clean, full-stack Personal OS built with **Next.js (App Router)**, **NestJS**, **Prisma**, **PostgreSQL 16**, **pnpm**, and **Docker Compose**.

## Modules

- **Overview Dashboard**: Live summary widgets across Finance, Today's Tasks, Upcoming Calendar Events, and Lifestyle Habits.
- **Finance & Net Worth**:
  - Bank Accounts & Cards (bank/debit/credit, last 4 digits only, credit limit, current balance, category subtotal)
  - Physical Assets (cash, gold/jewelry, watches, vehicles, real estate, equipment, purchase & current values, notes)
  - Platform Investments (grouped by broker/platform + overall subtotal)
  - Automatic Net Worth & Subtotals summary header
- **Calendar**: Month / Week / Day agenda views with full CRUD, categories, color tags, and all-day events.
- **Daily Tasks & Goals**: Priority tasks (`LOW` / `MEDIUM` / `HIGH`), due dates, completion toggles, plus Daily & Weekly goal progress tracking.
- **Notes**: Create, edit, search, pin/unpin, tag, and delete notes with updated timestamps.
- **Lifestyle**: Custom recurring habits with daily check-ins & streak counters, plus daily mood/energy (1–5), sleep hours, and reflection logs.
- **Authentication**: JWT + HTTP-only cookies (`POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`), full `userId` data isolation on every endpoint.

## Quick Start (Docker Compose)

```bash
cp .env.example .env
docker compose up --build
```

### Services & Ports

| Service    | URL / Port                    |
| ---------- | ----------------------------- |
| Frontend   | http://localhost:3000         |
| Backend    | http://localhost:4000         |
| Swagger    | http://localhost:4000/api/docs|
| Adminer    | http://localhost:8080         |
| PostgreSQL | localhost:5432                |

## Monorepo Layout

```text
.
├── apps/
│   ├── api/        # NestJS + Prisma + Swagger
│   └── web/        # Next.js App Router + Tailwind CSS
├── docker-compose.yml
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
└── package.json
```

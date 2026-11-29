# Lomi Architecture & Developer Guide

## 1. Overview
Lomi is a modular personal operating system integrating **Lifestyle**, **Productivity**, and **Finance** into a cohesive experience.

```
Lomi Monorepo
├── apps/
│   ├── web/                     # Next.js 16 (React 19, Tailwind CSS v4, Turbopack)
│   └── api/                     # NestJS 10 (Fastify/Express, Modular Monolith, Swagger)
├── packages/
│   ├── database/                # Prisma ORM, PostgreSQL schema, Seed scripts
│   └── contracts/               # Shared Zod schemas, DTOs, Enums, API types
├── infra/
│   └── docker-compose.yml       # Local PostgreSQL 16 + Adminer
└── docs/
    └── ARCHITECTURE.md          # Architecture & setup documentation
```

---

## 2. Monorepo Configuration
- **Package Manager**: `pnpm` workspaces (configured in `pnpm-workspace.yaml`).
- **Orchestration**: `turbo` (Turborepo) managing caching and pipeline execution.

### Key Commands:
* `pnpm install`: Install dependencies across all apps and packages.
* `pnpm dev`: Start both Next.js frontend and NestJS API in parallel.
* `pnpm build`: Build all workspaces in topological dependency order.
* `pnpm db:generate`: Generate Prisma Client in `@lomi/database`.
* `pnpm db:push`: Synchronize Prisma schema with PostgreSQL database.
* `pnpm db:studio`: Launch Prisma Studio UI.

---

## 3. Technology Stack & Design Decisions

### A. Frontend (`apps/web`)
* **Framework**: Next.js 16 with App Router.
* **Styling**: Tailwind CSS v4 using modern `@import "tailwindcss"` and theme variables.
* **Icons**: `lucide-react`.
* **Type Safety**: Strictly typed from `@lomi/contracts`.

### B. Backend API (`apps/api`)
* **Framework**: NestJS 10.
* **Architecture**: Modular Monolith separated by domain:
  * `AuthModule`: JWT-based authentication with bcrypt password hashing.
  * `FinanceModule`: Financial ledgers, multi-account tracking, double-entry/decimal arithmetic.
  * `ProductivityModule`: Task management (priority, status), habit tracking with streaks.
  * `LifestyleModule`: Daily wellness metrics (sleep, energy, hydration) and mood-tagged journaling.
  * `HealthModule`: System uptime and database connectivity probe.
* **Documentation**: Auto-generated Swagger UI accessible at `http://localhost:4000/api/docs`.

### C. Persistence & Database (`packages/database`)
* **Database**: PostgreSQL 16 (via Docker).
* **ORM**: Prisma Client.
* **Precision**: Financial amounts use `Decimal(14, 4)` to guarantee zero floating-point arithmetic errors.

---

## 4. Getting Started Locally

1. **Start the database container**:
   ```bash
   docker compose -f infra/docker-compose.yml up -d
   ```
2. **Install dependencies**:
   ```bash
   pnpm install
   ```
3. **Generate Prisma client and push schema**:
   ```bash
   pnpm db:generate
   pnpm db:push
   ```
4. **Run development servers**:
   ```bash
   pnpm dev
   ```
   * Web: `http://localhost:3000`
   * API: `http://localhost:4000/api`
   * Swagger Docs: `http://localhost:4000/api/docs`
   * Adminer DB UI: `http://localhost:8080`

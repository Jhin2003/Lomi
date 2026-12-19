<div align="center">

# Lomi

**A minimalist, self-hosted Personal OS uniting finances, daily habits, calendar, connected Markdown notes, an interactive Mind Graph, local Graph-RAG AI, and built-in creative tools.**

[![Next.js](https://img.shields.io/badge/Next.js-15.2-000000?style=flat-square&logo=next.js&logoColor=white)](https://nextjs.org/)
[![NestJS](https://img.shields.io/badge/NestJS-10-E0234E?style=flat-square&logo=nestjs&logoColor=white)](https://nestjs.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-5.22-2D3748?style=flat-square&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Ollama](https://img.shields.io/badge/Ollama-Local%20LLM-111113?style=flat-square&logo=ollama&logoColor=white)](https://ollama.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

<br />

<img src="./docs/screenshots/hero-overview.png" alt="Lomi Personal OS Overview Dashboard showing Net Worth, Tasks, Upcoming Calendar Events, Lifestyle Habits, and Recent Notes" width="100%" />

</div>

---

## Overview & Feature Highlights

**Lomi** is designed as a calm, monochrome dark-mode workspace for everyday life management—running 100% locally with zero third-party cloud lock-in or paid AI API keys.

- **Overview Dashboard**: Live daily snapshot of Total Net Worth, Tasks & Priorities, Upcoming Calendar Events, Lifestyle Habits & daily check-ins, and Recent Notes.
- **Finance & Net Worth**: Track Bank Accounts & Cards (last 4 digits only, credit limits, balances), Physical Assets (with optional photo uploads up to 5 MB), and Platform Investments grouped by broker.
- **Calendar**: Month, Week, and Day agenda views with exact scheduled times and automated **30-minute advance** and **start-time** reminders (Web Notifications API + in-app toast fallback).
- **Daily Tasks & Goals**: Priority checklist (`LOW` / `MEDIUM` / `HIGH`), due dates, completion toggles, and Daily/Weekly goal progress counters.
- **Lifestyle Tracker**: Recurring daily habits with streak tracking and compact 7-day history, paired with daily mood, energy, sleep hours, and reflection check-ins.
- **Upgraded Notes Workspace**: Split/Edit/Preview Markdown editor with live callouts, interactive checklists, code blocks, `#tags`, folders, pinned notes, sort & full-text search, auto-save, quick templates, `.md` export, inline `[[wikilink]]` autocomplete, and collapsible **Backlinks & Linked Notes**.
- **Interactive Mind Graph**: Force-directed Retina canvas visualizing every note and its connections via explicit `[[wikilinks]]`, shared `#tags`, and TF-IDF semantic similarity—with hover highlighting, click preview cards, **Local Graph (1–2 hop)** mode, pan/zoom/drag, and folder/tag filters.
- **Local AI Talk + Notes & Mind Graph RAG**: Private Ollama-powered assistant with toggleable `Use Notes` and `Include Mind Graph Context` grounding, inline clickable `[Note Title]` citations, and a collapsible **Sources & Graph Path Used** drawer.
- **Built-in Tools Suite**: Extensible Tools section featuring **AI Talk** and a client-side **Pixel Converter** (image-to-pixel resolution downscaler with presets `16×16`–`256×256`, custom dimensions, palette quantization, and crisp `1×`–`16×` export).

---

## Visual Feature Walkthrough

### 1. Connected Notes Workspace
Write structured Markdown with live split preview, interactive checklists, callouts (`> [!TIP]`, `> [!NOTE]`, `> [!IMPORTANT]`, `> [!WARNING]`), code blocks, folders, `#tags`, quick templates, and `.md` export. Typing `[[` triggers inline note autocomplete, while the collapsible **Backlinks & Linked Notes** panel tracks outgoing links and incoming references with one-click navigation.

![Upgraded Lomi Notes workspace featuring Split Markdown editor and live preview, callouts, interactive checklists, wiki-links, and Backlinks panel](./docs/screenshots/notes-workspace.png)

---

### 2. Interactive Mind Graph
Explore your personal knowledge base on a sleek, HiDPI constellation canvas featuring jewel-scale dark-glass nodes, curved gradient hairline edges with micro-chevrons, floating typography, and glassmorphic controls. Toggle **Links** (`[[wikilinks]]`), **Tags** (shared `#tags`), and **Suggested** similarity edges, hover to isolate 1-hop neighborhoods, or click any node to open the floating glass inspector and switch into **Local Graph (1–2 hop)** mode.

![Sleek Interactive Mind Graph displaying dark-glass constellation nodes, curved gradient hairline edges, selected node neighborhood, and glassmorphic preview card](./docs/screenshots/mind-graph.png)

---

### 3. Local LLM Chat with Notes RAG + Mind Graph Context
Ground local Ollama responses in your personal notes without sending data to external APIs. Toggle **Use Notes** to retrieve top matching notes, and enable **Include Mind Graph Context** to traverse 1–2 hops along `[[wikilinks]]` and shared tags. Assistant replies include clickable inline `[Note Title]` citations and a transparent **Sources & Graph Path Used** drawer.

![Lomi AI Talk chat with Use Notes and Include Mind Graph Context enabled, showing inline clickable note citations and expanded Sources and Graph Path drawer](./docs/screenshots/llm-notes-graph-rag.png)

---

### 4. Image Pixel Converter (Tools)
Convert any `.png`, `.jpg`, `.jpeg`, or `.webp` image into razor-sharp pixel art directly in the browser using HTML5 Canvas with `imageSmoothingEnabled = false`. Includes `16×16` through `256×256` presets, custom `8–512 px` dimensions with aspect ratio lock and fit modes (`Contain`, `Cover Crop`, `Stretch`), median-cut color palette quantization (`8`–`64` colors), grid overlay, transparency preservation, and crisp `1×`–`16×` `.png`/`.webp` export.

![Lomi Pixel Converter tool showing side-by-side Original vs 32x32 Pixelated preview with 16-color palette quantization, grid overlay, and export scale controls](./docs/screenshots/tool-pixel-converter.png)

---

## How Notes RAG + Mind Graph Context Works

When **Use Notes** is enabled in **AI Talk**, the NestJS backend (`apps/api/src/notes/note-graph.util.ts` & `apps/api/src/tools/tools.service.ts`) scores all of the user's notes locally using a fast hybrid **BM25/TF-IDF + keyword/tag/folder matcher**—requiring no paid embeddings API. When **Include Mind Graph Context** is also enabled, Lomi expands 1–2 hops from the top seed notes along explicit `[[wikilinks]]`, shared `#tags`, and TF-IDF similarity edges (capped cleanly to a character budget) and injects both the **Graph Relationships** and **Retrieved Note Excerpts** into the Ollama prompt.

```mermaid
flowchart LR
    Q["User Question"] --> R["Hybrid BM25 / Tag Retrieval\n(Top 3–4 Seed Notes)"]
    R --> G{"Mind Graph\nContext ON?"}
    G -- Yes --> E["1–2 Hop Graph Expansion\n([[wikilinks]], #tags, similarity)"]
    G -- No --> P["Prompt Augmentation\n(Budgeted Note Excerpts)"]
    E --> P2["Prompt Augmentation\n(Graph Paths + Seed & Neighbor Notes)"]
    P --> L["Local Ollama LLM\n(e.g. ministral-3:3b)"]
    P2 --> L
    L --> A["Grounded Answer +\nClickable [Note Title] Citations &\nSources / Graph Path Drawer"]
```

---

## Tools Overview

Lomi's **Tools** module (`/tools`) is built with an extensible tab switcher so new local utilities plug right in:

| Tool | Description | Key Capabilities |
| :--- | :--- | :--- |
| **AI Talk** | Private local LLM assistant backed by Ollama | `Use Notes` RAG, `Include Mind Graph Context` 1–2 hop expansion, clickable `[Note Title]` citations, collapsible Sources & Graph Path drawer, live Ollama status indicator |
| **Pixel Converter** | Client-side image-to-pixel resolution downscaler | `16×16` / `32×32` / `64×64` / `128×128` / `256×256` presets, custom `8–512 px` with Aspect Lock & `Contain`/`Cover`/`Stretch`, `8`–`64` color median-cut quantization, Grid Overlay, PNG transparency, `1×`–`16×` PNG/WebP export |

---

## Tech Stack & Project Structure

- **Frontend (`@lomi/web`)**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 3.4, `lucide-react`, HTML5 Canvas (Mind Graph & Pixel Converter).
- **Backend (`@lomi/api`)**: NestJS 10, Prisma 5.22 ORM, PostgreSQL 16, JWT + `httpOnly` Cookie Auth (`passport-jwt`), Swagger OpenAPI docs (`/api/docs`).
- **Local AI**: Ollama (`OLLAMA_URL` / `OLLAMA_MODEL`, default `ministral-3:3b`).
- **Workspace & Containers**: `pnpm` workspaces, Docker Compose (`postgres`, `adminer`, `ollama`, `api`, `web`).

```text
Lomi/
├── apps/
│   ├── api/                        # NestJS backend & Prisma schema
│   │   ├── prisma/
│   │   │   ├── migrations/         # PostgreSQL migrations (incl. Note.folder)
│   │   │   └── schema.prisma       # Users, Finance, Calendar, Tasks, Notes, Lifestyle
│   │   └── src/
│   │       ├── auth/               # JWT + cookie auth guard & strategy
│   │       ├── calendar/           # Scheduled events & reminders API
│   │       ├── dashboard/          # Aggregated overview endpoint
│   │       ├── finance/            # Accounts, Physical Assets (+ uploads), Investments
│   │       ├── lifestyle/          # Habits, streaks & daily check-ins
│   │       ├── notes/              # Notes CRUD, /notes/graph & note-graph.util.ts (RAG)
│   │       ├── prisma/             # Global PrismaService
│   │       ├── tasks/              # Tasks & Daily/Weekly goals
│   │       └── tools/              # Ollama AI Talk + Notes/Graph RAG pipeline
│   └── web/                        # Next.js 15 frontend (App Router)
│       └── src/
│           ├── app/
│           │   ├── page.tsx        # Overview Dashboard
│           │   ├── finance/        # Finance & Net Worth
│           │   ├── calendar/       # Month / Week / Day Calendar
│           │   ├── tasks/          # Daily Tasks & Goals
│           │   ├── notes/          # Upgraded Markdown Notes & Backlinks workspace
│           │   ├── mind-graph/     # Interactive Mind Graph page
│           │   ├── lifestyle/      # Habits & Daily Check-ins
│           │   └── tools/          # AI Talk (Graph-RAG) & Pixel Converter
│           ├── components/
│           │   ├── layout/         # AppShell monochrome sidebar navigation
│           │   ├── notes/          # MarkdownPreview, MindGraph canvas, templates
│           │   ├── tools/          # PixelConverter canvas & quantization engine
│           │   └── ui/             # Reusable Modal & Select primitives
│           ├── context/            # Auth & Toast providers
│           └── lib/                # Typed API client, interfaces & utilities
├── docs/
│   ├── ARCHITECTURE.md
│   └── screenshots/                # HiDPI documentation screenshots
├── docker-compose.yml
├── .env.example
├── package.json
└── pnpm-workspace.yaml
```

---

## Getting Started (Local Setup)

### Prerequisites
- **Node.js 20+** and **pnpm 11+** (for local development), **OR** **Docker Desktop** (recommended for one-command full stack including PostgreSQL 16 and Ollama).

### Environment Configuration (`.env.example`)
Copy `.env.example` to `.env` before running:

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | `lomi` / `lomipassword` / `lomi_dev` | PostgreSQL credentials |
| `DATABASE_URL` | `postgresql://lomi:lomipassword@postgres:5432/lomi_dev?schema=public` | Prisma connection string (use `localhost` instead of `postgres` when running API outside Docker) |
| `JWT_SECRET` / `JWT_EXPIRATION` | `lomi-super-secure-...` / `7d` | Auth token signing & lifetime |
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000` | Backend URL consumed by Next.js |
| `OLLAMA_URL` | `http://ollama:11434` | Local Ollama endpoint (use `http://localhost:11434` outside Docker) |
| `OLLAMA_MODEL` | `ministral-3:3b` | Any Ollama model tag (e.g., `llama3.2:1b`, `qwen2.5:3b`, `mistral`) |

---

### Option A: Docker Compose (Recommended — Full Stack)

**Windows (PowerShell):**
```powershell
Copy-Item .env.example .env
docker compose up -d --build
docker compose exec ollama ollama pull ministral-3:3b
```

**macOS / Linux:**
```bash
cp .env.example .env
docker compose up -d --build
docker compose exec ollama ollama pull ministral-3:3b
```

### Option B: Local Development (Hot Reload)

Start PostgreSQL & Ollama (via Docker or local installs), point `DATABASE_URL` and `OLLAMA_URL` in `.env` to `localhost`, then run:

**Windows (PowerShell):**
```powershell
Copy-Item .env.example .env
pnpm install
pnpm db:generate
pnpm db:push

# Terminal 1 — NestJS API (http://localhost:4000)
pnpm dev:api

# Terminal 2 — Next.js Web (http://localhost:3000)
pnpm dev:web
```

**macOS / Linux:**
```bash
cp .env.example .env
pnpm install
pnpm db:generate
pnpm db:push

# Terminal 1 — NestJS API (http://localhost:4000)
pnpm dev:api

# Terminal 2 — Next.js Web (http://localhost:3000)
pnpm dev:web
```

### Services & Ports

| Service | URL |
| :--- | :--- |
| **Frontend (Next.js)** | `http://localhost:3000` |
| **Backend API (NestJS)** | `http://localhost:4000` |
| **Swagger API Docs** | `http://localhost:4000/api/docs` |
| **Adminer (DB UI)** | `http://localhost:8080` |
| **PostgreSQL 16** | `localhost:5432` |
| **Ollama Local LLM** | `http://localhost:11434` |

---

## Troubleshooting

- **Ollama model not ready in AI Talk**: Pull the model configured in `OLLAMA_MODEL` via `docker compose exec ollama ollama pull ministral-3:3b` (or `ollama pull ministral-3:3b` if running Ollama natively) and click **Status** inside AI Talk.
- **Prisma schema out of sync after pulling updates**: Run `pnpm db:generate` followed by `pnpm db:migrate` (or `pnpm db:push` for local dev) so the `Note.folder` column and indexes are applied.
- **PowerShell script execution policy error on `pnpm`**: Run commands using `pnpm.cmd` (e.g., `pnpm.cmd build`) or allow local scripts via `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- **Mind Graph looks sparse**: Add `[[Note Title]]` links between notes or share `#tags` across notes—the graph updates automatically on refresh.

---

## Contributing & License

Contributions, bug reports, and new local tools for the **Tools** module are welcome! Fork the repository, create a feature branch, verify `pnpm build` passes with zero errors, and open a pull request.

This project is released under the **MIT License**.

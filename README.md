# Online Learning & Course Recommendation Platform

A full-stack, modular **LMS & Hybrid Course Recommendation Platform** built with **Next.js (React + Tailwind CSS)**, **NestJS + Prisma + PostgreSQL**, **Meilisearch**, **Redis**, **FastAPI (Python + scikit-learn + pandas)**, and **Docker Compose**.

Includes a **zero-infrastructure Local Execution Runner** (`local-runner/`) backed by Node.js 22 (`node:sqlite`) and Python 3 (`Flask` + `scikit-learn` + `pandas`) so the entire 10-step platform can be executed, tested, and explored immediately without Docker, PostgreSQL, or Redis.

---

## Architecture & Repository Layout

```text
├── apps/
│   ├── web/                # Next.js (App Router) + Tailwind CSS + Playwright E2E
│   ├── api/                # NestJS + Prisma (PostgreSQL) + JWT + Meilisearch + Analytics + Jest
│   └── reco/               # FastAPI + scikit-learn (TF-IDF + Co-occurrence + Skill-Gap) + pytest
├── infra/
│   ├── docker-compose.yml  # Postgres 16, Redis 7, Meilisearch, API, Reco, Web
│   └── seed.ts             # Idempotent Prisma seed script (users, skills, courses, lessons, quizzes, events)
├── local-runner/           # Standalone executable runtime (Node node:sqlite + Python sklearn/Flask + Web UI)
├── data/                   # Seeded dataset, exported interactions CSV, and local SQLite database
├── outputs/                # Captured execution artifacts, API snapshots, recommendations, certificates, KPIs
├── .env.example
├── .gitignore
└── package.json
```

---

## Implemented 10-Step Capabilities

1. **Modular Architecture**: Decoupled Next.js UI (`apps/web`), NestJS LMS API (`apps/api`), and Python Recommender (`apps/reco`).
2. **Prisma Data Model (`apps/api/prisma/schema.prisma`)**: `User`, `Course`, `Lesson`, `Enrollment`, `Progress`, `Rating`, `Skill` (M:N), `Interaction`, `Wishlist`, `Quiz`, `QuizAttempt`, and `Certificate`.
3. **NestJS Auth & Validation (`apps/api/src/auth`)**: JWT authentication (`POST /auth/register`, `POST /auth/login`), role guards (`STUDENT`, `INSTRUCTOR`, `ADMIN`), Helmet, CORS, and `class-validator` DTOs.
4. **Search & Filters (`apps/api/src/search`)**: Meilisearch indexing on course create/update and faceted search (`q`, `level`, `skill`, `minRating`).
5. **Hybrid Recommender (`apps/reco/app.py`)**: TF-IDF (`ngram_range=(1,2)`) cosine similarity + user-course co-occurrence + cold-start popularity + skill-gap matching across `/recommend/user`, `/recommend/similar`, and `/recommend/skillgap`.
6. **Events & ETL Pipeline (`apps/api/src/interactions`, `apps/api/src/jobs`)**: Tracks `view`, `wishlist`, `enroll`, `start_lesson`, `finish_lesson`, `rate`, and `quiz_pass`, exports interaction CSVs, and reloads the recommender via `/_load`.
7. **Next.js Frontend (`apps/web/app`)**: Home ("For You"), Catalog (Search & Filters), Course Detail ("Similar Courses"), Lesson Player, Skill-Gap Goals, Profile & Certificates, and Admin Analytics.
8. **Player, Progress, Quizzes & Certificates**: Watch-time tracking (90% threshold auto-completes lessons), MCQ quizzes with pass thresholds, automatic `COMPLETED` enrollment status, and verifiable certificates.
9. **3 Recommendation Surfaces**: Home "For You", Course Page "Similar Courses", and Career "Skill-Gap".
10. **Hardening & QA**: Analytics KPIs (`GET /analytics/kpis`), scheduled jobs, `infra/docker-compose.yml`, Jest specs, Playwright E2E spec, and Python `pytest` suite.

---

## Quick Start

### Option A: Docker Compose (Full Stack)

```bash
cp .env.example .env
docker compose -f infra/docker-compose.yml up --build
```

Services:
- Web UI: `http://localhost:3000`
- LMS API: `http://localhost:3001`
- Recommender API: `http://localhost:8000`
- Meilisearch: `http://localhost:7700`
- PostgreSQL: `localhost:5432`
- Redis: `localhost:6379`

### Option B: Standalone Local Execution (No Docker/Postgres/Redis Required)

Requires **Node.js 22+** and **Python 3.10+** (`flask`, `pandas`, `scikit-learn`, `pytest`, `requests`):

```bash
# Run full automated end-to-end execution and regenerate data/ & outputs/
node local-runner/run_e2e.mjs

# Run Python recommender unit tests
pytest local-runner/test_reco_local.py -v

# Start interactive local portal (LMS API + sklearn Recommender + Web UI)
node local-runner/server.mjs
```

---

## Captured Data & Outputs

- `data/lms.db` — Seeded and updated SQLite database
- `data/courses_catalog.json` — Full seeded course catalog with skills & lessons
- `data/interactions_export.csv` — Exported user-course interaction event log for ETL
- `outputs/api_responses.json` — Live HTTP snapshots across Auth, Catalog, Search, Enrollments, Progress, Quizzes, Certificates, Ratings, Wishlists, and Analytics
- `outputs/recommendations_snapshot.json` — Live outputs from `/recommend/user`, `/recommend/similar`, and `/recommend/skillgap`
- `outputs/analytics_kpis.json` — Course CTR, enroll conversion, lesson completion %, quiz pass rate, and recommendation CTR
- `outputs/certificates/` — Generated course completion certificates (JSON & HTML)
- `outputs/e2e_verification_report.json` — End-to-end assertion summary
- `outputs/execution_log.txt` — Timestamped execution log

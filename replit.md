# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## Project: MyCPE One

Modular enterprise SaaS platform. Phase 1 ships with a fully functional **Recruitment / ATS** module plus visible **Coming Soon** placeholders for **HR & Admin** and **IT** so the multi-module nature is obvious to users.

### Artifacts
- `artifacts/mycpe-one` — React + Vite frontend (root path `/`)
- `artifacts/api-server` — Express 5 API at `/api/*`
- `lib/api-spec` — OpenAPI source of truth (`openapi.yaml`)
- `lib/api-client-react` — Orval-generated React Query hooks
- `lib/api-zod` — Orval-generated Zod request/response schemas
- `lib/db` — Drizzle schemas (users, jobs, candidates, applications, distributions, notes, calls, activity, candidate_embeddings, job_pool_matches)

### Recruitment Module Features
- Dashboard with KPIs, pipeline breakdown chart, recent activity feed
- Jobs CRUD, AI job description generation (real provider with mock fallback), publish/close/reopen, edit, **publish-time job-board picker (LinkedIn, Indeed, Naukri, ZipRecruiter, Glassdoor, Monster, Google Jobs, Career Page) with "Post to more boards" follow-up flow** (idempotent: unique constraint on `(job_id, platform)` in distributions table), shareable link
- Candidates CRUD, career-page intake form, AI resume parsing with mock fallback, ranked candidates per job
- Drag-and-drop pipeline kanban (Applied → Screening → Interview → Selected → Rejected) using `@hello-pangea/dnd`
- Per-candidate notes and call recordings with AI-powered summary, sentiment, key points (mock fallback when no key)
- **Smart resume search (semantic, Phase 1)** — `POST /api/candidates/search` embeds the natural-language query and ranks candidates by cosine similarity over per-section resume embeddings (`summary`, `skills`, `work_history`, `education`). Strictly tenant-scoped via `business_id` filter on every query. Frontend toggle on `/candidates` between Smart and Keyword search, score badges, expandable "Why this matched" snippets, and filters for years of experience / location / source.
- **Resource Pool Scanner** — "Pool Analysis" tab on published/closed Job Detail pages. One-click `POST /jobs/:id/scan-pool` runs hybrid search (vector ANN + FTS + RRF) against the full candidate pool using job title + skills + description as the query; scores merged with skill-overlap fallback for candidates without embeddings. Results stored in `job_pool_matches` table (upsert on re-scan). Paginated ranked list with score badges (green/amber/red), star shortlist toggle, and "Add to Pipeline" per-candidate action. Candidateds already in the pipeline show "In Pipeline" indicator.

### Embeddings (Phase 1 semantic search)
- pgvector extension enabled. Schema in `lib/db/src/schema/candidateEmbeddings.ts`: `candidate_embeddings` table with `vector(1536)` column, composite index `(business_id, candidate_id, section)`, and HNSW cosine index.
- `artifacts/api-server/src/lib/embeddings.ts` — `embedText(businessId, text)` chooses an embedding source in this order: (1) OpenAI `text-embedding-3-small` using the per-business OpenAI key (mirrors `aiClient.ts`); (2) local sentence-transformer `Xenova/all-MiniLM-L6-v2` (384-dim) deterministically tiled to 1536 dims and re-normalized — see `lib/localEmbedder.ts`; (3) deterministic hash embedding as a true last resort if neither model is reachable. The local model is warm-loaded on api-server startup so the first user request isn't penalized. `embedAndStoreCandidate(candidate)` rebuilds all four section rows for a candidate.
- Embeddings are generated asynchronously after `POST /candidates` and `PATCH /candidates/:id` (non-blocking). On failure, the candidate is still created/updated and a row is inserted into `embedding_retry_queue` so a background worker (`startEmbeddingRetryWorker()` in `lib/embeddingRetry.ts`, ticks every 30s, up to 5 attempts with exponential backoff) re-tries until success. `DELETE /candidates/:id` also cleans up embeddings (cascade also drops queue rows).
- `POST /api/admin/embeddings/backfill` (superadmin) starts a batched, retrying, resumable backfill that generates embeddings for any candidates that don't yet have them; the request returns immediately and the job runs in the background. Poll `GET /api/admin/embeddings/backfill` for `{ running, processed, failed, total, percentage, model, lastError }`. Re-POST is a no-op while running and resumes from where it left off (the job only processes candidates that still lack embeddings). Progress is mirrored to `embedding_backfill_jobs` on every batch and on every failure so it survives process restarts; on boot, `recoverBackfillState()` flips any orphaned `running=true` row to `false` with a "process restarted before completion" note so a fresh POST cleanly resumes.
- pgvector is enabled at api-server startup (`ensureDatabaseExtensions()` in `artifacts/api-server/src/lib/seed.ts`) so every environment self-heals.
- Tenant-isolation integration test: `pnpm --filter @workspace/api-server run test:tenant-isolation` (requires the api-server workflow to be running) creates two fresh businesses, embeds overlapping resumes, and asserts that searches in each business never leak the other's candidates.

### Multi-tenant Auth & Modules
- Three-tier identity model:
  - **Superadmin** — `super@my-cpe.com` / `super123`. No `business_id`. Manages all businesses & their module entitlements via `/admin`.
  - **Business Admin** — Tenant owner. Manages users for their business via `/users`, including each user's per-module access.
  - **Member** — Regular user; access scoped by intersection(business modules, user modules).
- Cookie session auth: `mycpe_sid` httpOnly cookie, 7d expiry, sessions table. `bcryptjs` for password hashing.
- API endpoints:
  - `POST /api/auth/login` / `POST /api/auth/logout` / `GET /api/me`
  - `/api/admin/businesses*` — superadmin-only CRUD + `PUT /:id/modules` for entitlements
  - `/api/users*` — business-admin-only user management
  - All recruitment endpoints scoped by `req.user.businessId` and gated by `requireModule("recruitment")`
- Frontend: `AuthProvider` + `AuthGate` / `RoleGate` / `ModuleGate` wrappers. Sidebar nav and module dropdown driven by `/me.allowedModules`. Separate `AdminLayout` for the Superadmin Console at `/admin`.
- Demo seed (`artifacts/api-server/src/lib/seed.ts`) creates: 1 superadmin, 1 business "Acme Corp" with all 3 modules enabled, Priya Menon as `business_admin`, plus all recruitment demo data scoped to Acme.
- `lib/api-client-react/src/custom-fetch.ts` defaults to `credentials: "include"` so session cookies survive cross-origin deployments.

### AI Providers (Superadmin)
- Per-business OpenAI / Anthropic / Google Gemini API key management at `/admin/api-keys`.
- Schema: `business_ai_credentials` (`lib/db/src/schema/businessAiCredentials.ts`). API keys stored AES-256-GCM encrypted using the `AI_KEYS_SECRET` env var; only the last four characters are returned to the UI.
- Endpoints under `/api/admin/businesses/:id/ai-credentials` (list / upsert / patch / delete / test) — superadmin only. The `/test` endpoint sends a tiny prompt to the live provider and returns the result.
- AI client lives in `artifacts/api-server/src/lib/aiClient.ts`. It picks the active credential (preferring the one flagged `isDefault`) and dispatches via `fetch` to OpenAI Chat Completions, Anthropic Messages, or Gemini generateContent.
- Real-AI wiring with mock fallback:
  - `POST /api/jobs/generate-jd` returns `source: "ai"` when a key is configured and the call succeeds; falls back to `source: "mock"` otherwise.
  - `POST /api/candidates` uses AI to parse the resume when a key + resume text are present, else uses the mock parser.
  - `POST /api/candidates/:id/calls` summarizes via AI when a key + transcript are present, else uses the mock summarizer.

### Platform Storage (Cloudflare R2)
- A single platform-wide Cloudflare R2 bucket holds both candidate resumes (`resumes/{businessId}/{candidateId}/...`) and superadmin database backups (`db-backups/...`). There is no per-business R2 config and no `PLATFORM_R2_*` env-var path.
- Schema: `platform_r2_configs` (`lib/db/src/schema/platformR2Configs.ts`) — single-row table enforced by a unique index on a `singleton` boolean. Access key + secret are AES-256-GCM encrypted with `AI_KEYS_SECRET`; only last-four hints are returned to the UI.
- Endpoints (superadmin): `GET / PUT / DELETE /api/admin/platform/r2-config` and `POST /api/admin/platform/r2-config/test` (real round-trip upload+delete against the configured bucket).
- The credentials editor lives in the Database tab (`/admin/database`) above the backup history. The API tab no longer has any R2 card.
- Backend helper `getR2Config()` in `artifacts/api-server/src/lib/r2Storage.ts` is parameterless and reads the singleton row; resume upload/download and backup create/list/restore all share it.
- Migration safety: the legacy `business_r2_configs` schema is intentionally kept (marked `@deprecated`) so `db:push` will not drop the table in environments that still have data. At server boot, `migratePlatformR2ConfigFromLegacy()` (idempotent) copies the first surviving legacy row into `platform_r2_configs` when the new table is empty. After all environments have migrated, follow-up Task #25 will drop the legacy schema entry and table.

### Mocks (intentional, no third-party setup required)
- `artifacts/api-server/src/lib/mockAI.ts` — JD generator, resume parser, call summarizer used as fallback when no provider key is configured (or the live call fails). Seed data also uses it.
- Mock distribution to job boards (no real API calls)
- Demo data seeded automatically on first server start in `artifacts/api-server/src/lib/seed.ts`

### Adding a New Endpoint (workflow)
1. Add operation to `lib/api-spec/openapi.yaml`
2. Run `pnpm --filter @workspace/api-spec run codegen`
3. Implement the route in `artifacts/api-server/src/routes/<resource>.ts` using Zod schemas from `@workspace/api-zod` for request validation and response shaping
4. Use the generated React Query hook from `@workspace/api-client-react` in the frontend

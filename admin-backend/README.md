# @vidya/api

Standalone NestJS 11 + Fastify 5 backend API and PostgreSQL database engine for Vidya (student + admin/principal surfaces).

## Setup & Run (Standalone)

```bash
node ../scripts/setup-env.mjs  # shared ../.env and service .env
npm install
npm run db:migrate
npm run db:seed
npm run dev          # Student API :4000 + Admin API :4100 (Swagger at /docs)
```

Or run one service at a time: `npm run dev:student`, `npm run dev:admin`, or
`npm run dev:legacy` (combined single process on `:4000`).

Both services share PostgreSQL and talk to each other over internal gRPC
(`:50051` student ProgressService, `:50052` admin ContentService). See
[`docs/services.md`](docs/services.md) for the split architecture and env vars.

Or launch full local stack (PostgreSQL + migrate + seed + API + pgweb + student-mobile Expo):
```bash
npm run stack
```

## Production Build & Start

```bash
npm run build
npm run start         # student API + admin API as two processes
npm run start:student # student API only (:4000, gRPC :50051)
npm run start:admin   # admin API only (:4100, gRPC :50052)
npm run start:legacy  # legacy combined API (:4000)
```

Container images: `Dockerfile.student` and `Dockerfile.admin` (`Dockerfile` is
the legacy combined image).

## Checks
```bash
npm run typecheck
npm test
```

## Key API areas

- Student auth/profile/onboarding (`/api/v1/auth`, `/api/v1/student/*`)
- Admin/principal auth (`/api/v1/admin/auth/*`) — school signup + login
- Super Admin (`/api/v1/super-admin/*`) — platform operator login and organisation creation
- Learning/content APIs (`/api/v1/*`)

See `docs/api-guide.md` for the detailed flows and request/response shapes.

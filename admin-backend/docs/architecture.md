# Vidya Backend Architecture

> **Split services:** the backend now builds two deployable APIs from this
> codebase — Student API (`src/main.student.ts`, `:4000`, gRPC `:50051`) and
> Admin API (`src/main.admin.ts`, `:4100`, gRPC `:50052`) — sharing one
> PostgreSQL schema. See [services.md](./services.md) for module ownership,
> gRPC contracts and configuration. The original `src/main.ts` combined entry
> point is retained for legacy local/backward compatibility.

Standalone **NestJS v11 + Fastify v5** services with raw `pg` PostgreSQL queries.

## Directory Structure

```text
backend/
├── src/
│   ├── main.ts                  # Server bootstrap (Fastify, CORS, multipart, static uploads, Swagger)
│   ├── app.module.ts            # Root module wiring ConfigModule, DbModule, MailerModule & feature modules
│   ├── config/                  # Environment loading & DB/port config
│   ├── common/                  # Global exception filter, IDs, upload paths, Zod pipes & OpenAPI helpers
│   ├── db/                      # PostgreSQL connection pool service (`DbService`)
│   ├── mailer/                  # Optional SMTP/contact ticket mailer
│   └── modules/                 # Domain feature modules
│       ├── auth/                # Student login, rotating refresh tokens, logout, /auth/me, JWT & RBAC guards
│       ├── curriculum/          # Classes -> subjects -> chapters -> sections
│       ├── health/              # /health and /health/db readiness checks
│       ├── learning/            # Overview, XP/streaks, study sessions, doubts, tasks, glossary
│       ├── notifications/       # Inbox list, detail, mark read / read-all
│       ├── schools/             # School directory lookup
│       ├── students/            # Onboarding, profile, avatar upload, settings, progress, bookmarks
│       ├── study-materials/     # Authenticated PDF listing & Range-aware streaming
│       └── support/             # Student complaints & support tickets
├── db/
│   ├── migrations/              # Ordered SQL schema files (001..008) + migrate.ts
│   ├── seeds/                   # Demo student, school & curriculum seed runner
│   └── src/                     # Shared PG pool & env helpers
├── test/                        # Automated Vitest unit suites
├── postman/                     # Exported Postman collection & globals
├── scripts/                     # Local PostgreSQL, pgweb, ngrok, and full-stack launcher scripts
└── docs/                        # Architecture, API, and onboarding guides
```

## Golden Rule (Request Flow)

```text
Request -> Controller (Zod validation & auth guards) -> Service (business rules) -> DbService (parameterized PG SQL)
```

Controllers must not embed SQL queries or business logic directly. Each module places its Zod request/response schemas under `dto/`.

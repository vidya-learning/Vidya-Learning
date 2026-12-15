# @vidya/api

Standalone NestJS 11 + Fastify 5 backend API and PostgreSQL database engine for Vidya (student + admin/principal surfaces).

## Setup & Run (Standalone)

```bash
cp .env.example .env
npm install
npm run db:migrate
npm run db:seed
npm run dev          # http://localhost:4000 (Swagger at /docs)
```

Or launch full local stack (PostgreSQL + migrate + seed + API + pgweb + student-mobile Expo):
```bash
npm run stack
```

## Production Build & Start

```bash
npm run build
npm start
```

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

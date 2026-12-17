# Vidya Learning

Monorepo for the Vidya school-learning platform: student web + mobile apps, an admin/principal mobile app, and the NestJS API.

## Applications

| Folder | What it is | Stack | Dev URL |
| --- | --- | --- | --- |
| `backend/` | Split backend: Student API (`:4000`) + Admin API (`:4100`), shared DB, gRPC | NestJS 11, Fastify 5, gRPC, raw `pg`, Zod, JWT, bcrypt | `http://localhost:4000` (student), `http://localhost:4100` (admin) |
| `student-web/` | Student web portal (Classes 6–10) | React 19, Vite, TypeScript | `http://localhost:5174` |
| `student-mobile/` | Student mobile app | Expo 58, React Native 0.88, NativeWind, Redux Toolkit | Expo (`npm run web` / Expo Go) |
| `admin-mobile/` | Admin / Principal mobile app (organisation signup + signin) | Expo 58, React Native 0.88, NativeWind, Redux Toolkit | Expo (`npm run web`) |

All front-ends share the **Terracotta + Cream** design tokens, Manrope/Inter fonts, and API-client conventions.

## Repository layout

```
backend/        API + DB migrations/seeds (src/modules/<feature>, db/migrations, db/seeds)
student-web/    Vite SPA
student-mobile/ Expo student app
admin-mobile/   Expo admin app
.github/        CI workflows, PR template, CODEOWNERS
```

## Prerequisites

- Node.js 22+
- PostgreSQL 16+ running locally (database/user/password can be anything matching your `.env`)
- Expo Go or a simulator for the mobile apps (optional)

## Setup

Each folder is a standalone project with its own `.env.example` and `.gitignore`.

### 1. Backend

```bash
cd backend
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
npm install
npm run db:migrate
npm run db:seed
npm run dev               # Student API :4000 + Admin API :4100 (gRPC :50051/:50052)
```

Swagger: `http://localhost:4000/docs` (student) and `http://localhost:4100/docs` (admin).
See [`backend/docs/services.md`](backend/docs/services.md) for the split architecture,
gRPC contracts, env vars and Dockerfiles (`Dockerfile.student` / `Dockerfile.admin`).

Checks: `npm run typecheck`, `npm test`, `npm run build`.

### 2. Student web

```bash
cd student-web
cp .env.example .env
npm install
npm run dev               # http://localhost:5174
```

Checks: `npm run lint`, `npm run build`.

### 3. Student mobile

```bash
cd student-mobile
cp .env.example .env
npm install
npm run web               # Expo web (uses :8081)
```

Checks: `npm run typecheck`, `npm test`, `npm run lint`.

### 4. Admin mobile

```bash
cd admin-mobile
cp .env.example .env
npm install
npm run web               # Expo web (pass --port 8082 if 8081 is taken)
```

Checks: `npm run typecheck`, `npm run lint`.

## Demo accounts (after `npm run db:seed`)

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| Student | `student@vidya.test` | `StudentDemo1!` | Onboarded Class 8 student |
| Student (not onboarded) | `meera.iyer@vidya.test` | `StudentDemo1!` | Exercises onboarding flow |
| Principal (admin) | `principal@vidya.test` | `PrincipalDemo1!` | Linked to ZPHS Gajuwaka, can use `admin-mobile` |
| Teacher (faculty) | `teacher@vidya.test` | `TeacherDemo1!` | Seeded for the upcoming faculty surface |
| Super Admin (platform) | `superadmin@vidya.app` | `SuperAdmin@123` | Hard-coded operator; override via `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` |

The seed is idempotent: re-run `npm run db:seed` any time to refresh demo data.

## API surface (`/api/v1`)

- **Student auth** — `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`
- **Admin auth** — `POST /admin/auth/signup`, `POST /admin/auth/login`, `POST /admin/auth/refresh`, `POST /admin/auth/logout`, `GET /admin/auth/me`
- **Super admin auth** — `POST /super-admin/auth/login`, `GET /super-admin/auth/me` (single hard-coded platform operator)
- **Super admin organisations** — `GET /super-admin/organisations`, `GET /super-admin/organisations/suggest-short-name?schoolName=...`, `POST /super-admin/organisations` (create organisation + provisions principal principal@<shortName>.org with one-time temp password)
- **Students** — profile, onboarding, avatar, settings, reading progress, bookmarks
- **Schools / curriculum** — school directory, classes → subjects → chapters → sections
- **Learning** — sessions, doubts, tasks, glossary, gamification
- **Notifications, study materials/PDFs, support**

Role rules: student tokens get `403` on admin routes and admin tokens get `403` on student routes. See `backend/docs/api-guide.md` and Swagger.

## CI

Every push/PR runs path-filtered workflows in `.github/workflows/`:

| Workflow | Runs |
| --- | --- |
| `backend-ci.yml` | typecheck, tests, build |
| `student-web-ci.yml` | lint, build |
| `student-mobile-ci.yml` | typecheck, tests, lint |
| `admin-mobile-ci.yml` | typecheck, lint |
| `migrate.yml` | manual DB migration (`workflow_dispatch`) |

## Collaboration workflow

`main` is the protected branch. Changes land through pull requests:

1. Create a branch: `git checkout -b feat/your-feature`
2. Commit and push: `git push -u origin feat/your-feature`
3. Open a PR against `main` (the PR template lists the checks to run).
4. Wait for the CI workflow(s) to pass and for the owner's review.
5. The owner merges the PR; direct pushes to `main` are blocked.

Never commit real `.env` files, secrets, database dumps, or `node_modules/`.

## Contributors

- `@23f3001167` — owner / reviewer
- `@Adhiksha007`
- `@nithinrankireddy`
- `@RAGHAVA-REDDY123`
- `@anand-velpuri`

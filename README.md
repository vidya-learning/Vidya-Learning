# Vidya Learning

Vidya is a monorepo for a school-learning platform with separate student and staff services, student web/mobile clients, and an admin/principal/teacher mobile client.

## Applications and local ports

| Folder | Purpose | Stack | Local URL |
| --- | --- | --- | --- |
| `backend/` | Student API, Admin API, shared PostgreSQL database and gRPC | NestJS 11, Fastify 5, PostgreSQL, gRPC, JWT | Student `:4000`, Admin `:4100` |
| `student-web/` | Student browser portal | React 19, Vite | `http://localhost:5174` |
| `student-mobile/` | Student app | Expo 58, React Native, NativeWind, Redux Toolkit | Expo web normally `:8081` |
| `admin-mobile/` | Principal, admin and teacher app | Expo 58, React Native, NativeWind, Redux Toolkit | Expo web always `:8083` |

Both mobile apps use the shared Vidya Terracotta + Cream design language, Manrope/Inter typography, safe-area layouts, accessible touch targets, and consistent loading/error/empty states.

## Repository layout

```text
backend/        NestJS APIs, gRPC services, migrations and seeds
student-web/    Vite student web application
student-mobile/ Expo student application
admin-mobile/   Expo admin/principal/teacher application
.github/        CI workflows and repository configuration
```

## Prerequisites

- Node.js 22+
- PostgreSQL 16+ or 18+
- npm
- Expo Go or an Android/iOS simulator for native testing (optional)

## First-time setup

Each application has its own `.env.example`, `.env`, `package.json`, lockfile and `node_modules`. Never commit `.env` files.

### 1. Backend

```powershell
cd C:\Users\hp\Desktop\Vidya\backend
Copy-Item .env.example .env
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

`npm run dev` starts both services:

| Service | REST | gRPC |
| --- | --- | --- |
| Student | `http://localhost:4000` | `50051` |
| Admin | `http://localhost:4100` | `50052` |

Health checks:

```text
http://localhost:4000/health
http://localhost:4100/health
```

Swagger:

```text
http://localhost:4000/docs
http://localhost:4100/docs
```

#### PostgreSQL on Windows

The standard `.env.example` uses PostgreSQL port `5432`:

```env
DB_HOST=127.0.0.1
DB_PORT=5432
DB_USERNAME=vidya
DB_PASSWORD=vidya
DB_NAME=vidya
```

If the local Windows PostgreSQL service cannot be started without administrator access, use a local PostgreSQL instance on another port. For the development fallback used on this machine:

```env
DB_HOST=127.0.0.1
DB_PORT=55432
DB_USERNAME=vidya
DB_PASSWORD=vidya
DB_NAME=vidya
```

Do not run `npm run dev` twice. A second backend instance causes `EADDRINUSE` errors on ports `4000`, `4100`, `50051` or `50052`.

### 2. Student web

```powershell
cd C:\Users\hp\Desktop\Vidya\student-web
Copy-Item .env.example .env
npm install
npm run dev
```

### 3. Student mobile

```powershell
cd C:\Users\hp\Desktop\Vidya\student-mobile
Copy-Item .env.example .env
npm install
npm run web
```

Student mobile uses:

```env
EXPO_PUBLIC_API_URL=http://localhost:4000
```

If port `8081` is already used:

```powershell
npm run web -- --port 8084
```

### 4. Admin mobile

```powershell
cd C:\Users\hp\Desktop\Vidya\admin-mobile
Copy-Item .env.example .env
npm install
npm run web
```

Admin mobile uses:

```env
EXPO_PUBLIC_API_URL=http://localhost:4100
```

Admin mobile always uses Expo web port `8083`, so it will not prompt when student mobile is using `8081`. The API port and Expo web port are different.

## Demo accounts

Run `npm run db:seed` in `backend/` first.

| Role | Email | Password | Use |
| --- | --- | --- | --- |
| Student | `student@vidya.test` | `StudentDemo1!` | Onboarded Class 8 student |
| Student not onboarded | `meera.iyer@vidya.test` | `StudentDemo1!` | Onboarding flow |
| Principal/admin | `principal@vidya.test` | `PrincipalDemo1!` | Admin dashboard and management |
| Teacher | `teacher@vidya.test` | `TeacherDemo1!` | Teacher workspace |
| Super admin | `superadmin@vidya.app` | `SuperAdmin@123` | Platform console |

The seed is idempotent and can be run again to restore demo data.

## Navigation and UX

### Student mobile

- Original per-screen bottom navbar restored: Home, Learn and Profile.
- Persistent bottom navigation treatment on detail screens.
- Tab state preservation when switching between Home, Learn and Profile.
- Slide, fade and modal transitions with gesture back support.
- Clear circular arrow back buttons with sensible fallback routes.
- Unread notification badges.
- Continue Learning progress cards.
- Loading skeleton cards.
- Snackbar feedback for actions such as bookmark removal.
- Offline/saved-data banners with retry actions.
- Accessible labels, selected states, alerts and progress indicators.

### Admin mobile

- Role-aware bottom navbar:
  - Admin/principal: Home, Manage, Profile.
  - Teacher: Home, Teach, Profile.
- Teacher floating Create Activity action.
- Same warm visual language, spacing, card styles and safe-area handling as student mobile.
- Clear arrow back controls and animated stack transitions.
- Loading placeholders, retry/error feedback and offline indicators.
- Existing teacher capabilities remain available: attendance, announcements, doubts, activities and study materials.
- Existing admin capabilities remain available: accounts, school management, curriculum, assignments, results and settings.

## API surface

The APIs are served under `/api/v1`.

- Student authentication, profile, onboarding and avatar
- Admin and teacher authentication
- Super-admin authentication and organisation provisioning
- Student curriculum: classes, subjects, chapters and sections
- Progress, bookmarks, learning sessions, doubts, tasks and glossary
- Attendance, results, announcements and study materials
- Notifications and support complaints
- Admin account, school, curriculum, assignment and settings management

Student tokens cannot access admin routes, and admin tokens cannot access student routes.

See:

- [`backend/docs/services.md`](backend/docs/services.md)
- [`backend/docs/api-guide.md`](backend/docs/api-guide.md)
- Swagger at the URLs listed above

## Verification commands

### Backend

```powershell
cd backend
npm run typecheck
npm test
npm run build
```

### Student mobile

```powershell
cd student-mobile
npm run typecheck
npm run lint
npm test
```

### Admin mobile

```powershell
cd admin-mobile
npm run typecheck
npm run lint
npm test
```

### Student web

```powershell
cd student-web
npm run lint
npm run build
```

## Troubleshooting

### `ECONNREFUSED 127.0.0.1:5432`

PostgreSQL is not running on the configured port. Start PostgreSQL or update `backend/.env` to the actual local port, then rerun:

```powershell
npm run db:migrate
npm run db:seed
```

### `EADDRINUSE` on backend ports

Only one `npm run dev` process should run. Stop the existing backend terminal with `Ctrl+C`, then start it once.

### `Internal server error` during sign-in

Check the backend health endpoints first. Sign-in requires a working database because security events and sessions are persisted:

```text
http://localhost:4000/health
http://localhost:4100/health
```

### Expo port already in use

Student mobile uses `8081` and admin mobile uses `8083`. If either port is occupied, stop the old Expo process before restarting:

```powershell
# In the relevant Expo terminal:
Ctrl+C
npm run web
```

This does not require changing `EXPO_PUBLIC_API_URL`; that variable points to the backend API.

## CI

The repository runs these workflows for pushes and pull requests targeting `main`:

| Workflow | Checks |
| --- | --- |
| `backend-ci.yml` | Typecheck, tests and build |
| `student-mobile-ci.yml` | Typecheck, tests and lint |
| `admin-mobile-ci.yml` | Typecheck, tests and lint |
| `student-web-ci.yml` | Lint and production build |
| `migrate.yml` | Manual database migration workflow |

## Git workflow

```powershell
git checkout main
git pull --ff-only origin main

git checkout -b feat/your-feature
git add .
git commit -m "describe your change"
git push -u origin feat/your-feature
```

Open a pull request against `main`, wait for CI and review, then merge through GitHub. Never commit real `.env` files, secrets, database dumps or `node_modules`.

## Contributors

- `@23f3001167` — owner / reviewer
- `@Adhiksha007`
- `@nithinrankireddy`
- `@RAGHAVA-REDDY123`
- `@anand-velpuri`

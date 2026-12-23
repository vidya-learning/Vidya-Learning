# Vidya Learning

Vidya is a monorepo for a school-learning platform with separate student, school staff, and platform administration services and clients.

## Applications and local ports

| Folder | Purpose | Stack | Local URL |
| --- | --- | --- | --- |
| `student-backend/` | Student API and student-facing modules | NestJS 11, Fastify 5, PostgreSQL, gRPC, JWT | Student `:4000` |
| `admin-backend/` | School admin, principal and faculty API | NestJS 11, Fastify 5, PostgreSQL, gRPC, JWT | Admin `:4100` |
| `superadmin-backend/` | Platform authentication, organisation management, settings and events | NestJS 11, Fastify 5, PostgreSQL, JWT | Platform `:4101` |
| `student-web/` | Student browser portal | React 19, Vite | `http://localhost:5174` |
| `student-mobile/` | Student app | Expo 58, React Native, NativeWind, Redux Toolkit | `http://localhost:8081` |
| `admin-mobile/` | Principal, admin and teacher app | Expo 58, React Native, NativeWind, Redux Toolkit | `http://localhost:8083` |
| `superadmin-mobile/` | Platform console for organisations and global settings | Expo 58, React Native, NativeWind, Redux Toolkit | `http://localhost:8084` |

The mobile apps use the shared Vidya Terracotta + Cream design language, Manrope/Inter typography, safe-area layouts, accessible touch targets, and consistent loading/error/empty states. School staff workflows stay in the admin app; platform workflows use the superadmin app and API.

## Repository layout

```text
student-backend/ Student API, migrations and student gRPC client
admin-backend/   Admin/faculty API and management modules
superadmin-backend/ Platform API and organisation management
student-web/    Vite student web application
student-mobile/ Expo student application
admin-mobile/   Expo admin/principal/teacher application
superadmin-mobile/ Expo platform administration application
.github/        CI workflows and repository configuration
```

## Prerequisites

- Docker Desktop with Docker Compose
- Expo Go or an Android/iOS simulator for native testing (optional)

Node.js and PostgreSQL are not required on the host for the Docker workflow.

## Environment setup

From the repository root, run `node scripts/setup-env.mjs` (Node 22 recommended).
It creates missing `.env` files, generates random JWT and gRPC secrets for a
new root file, and leaves existing files unchanged. For existing installations,
compare each file with its `.env.example` and add any missing settings manually.
Only the templates belong in Git.

| File | Settings |
| --- | --- |
| `.env` | PostgreSQL, JWT, gRPC, CORS, SMTP, upload limits and Compose ports/URLs |
| `student-backend/.env` | Content service mode, uploads and support contacts |
| `admin-backend/.env` | Progress service mode and uploads |
| `superadmin-backend/.env` | Platform operator credentials and platform API settings |
| `student-web/.env` | Public `VITE_API_BASE_URL` and optional support URL |
| `student-mobile/.env`, `admin-mobile/.env`, `superadmin-mobile/.env` | Public `EXPO_PUBLIC_API_URL` for each app |

For native development, start each service from its folder. Backend process
variables take precedence over root settings, followed by service settings.
Keep shared keys in the root only. If you change an API port, update the
corresponding native client URLs. Never put secrets in Expo or Vite variables.

Docker Compose 2.24+ reads the root settings and optional backend files.
Compose clients use `STUDENT_PUBLIC_API_URL`, `ADMIN_PUBLIC_API_URL`, and
`SUPERADMIN_PUBLIC_API_URL` from the root, defaulting to localhost on the
selected API ports. Rebuild the web image after changing its URL. Compose uses
its own PostgreSQL service; keep external
`DATABASE_URL` out of backend files when using this stack.

Defaults are for development. Before deployment set private database and
operator credentials, restrict CORS, and configure SMTP (blank host logs OTPs).
Never use the fallback credentials or signing key in production.

## Platform administration

The platform console runs as its own app and API. It handles operator sign-in,
organisation lifecycle, cross-organisation account management, global signup
settings, and security events. School accounts, curriculum, assignments, and
school profile workflows remain in `admin-mobile` and `admin-backend`.

For native development, configure `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`,
and `SUPER_ADMIN_NAME` in the private `superadmin-backend/.env` file. Start the
API with `npm run dev` from `superadmin-backend/`. Set
`EXPO_PUBLIC_API_URL=http://localhost:4101` in `superadmin-mobile/.env`, then run
`npm run web` from `superadmin-mobile/` (or `npm start -- --port 8084` for Expo Go).

Platform-only API routes include `/api/v1/super-admin/auth/*`,
`/api/v1/super-admin/organisations/*`, and platform management for accounts,
settings, and events under `/api/v1/management/*`. The school admin API does not
serve these routes.

## Docker setup

The complete local stack runs in Docker:

- PostgreSQL with a persistent named volume
- Database migrations and demo seed data
- Student API and gRPC service
- Admin API and gRPC service
- Platform administration API
- Student web portal
- Student Expo web app
- Admin Expo web app
- Platform Expo web app

The browser-facing apps use `localhost` API URLs, while the backend containers use Docker service names for internal database/gRPC communication.

### First run

```powershell
cd C:\Users\hp\Desktop\Vidya
make init
make up
```

`make init` pulls PostgreSQL, builds the images, starts the database, applies migrations, and seeds demo data. `make up` starts the complete stack.

If GNU Make is unavailable, use the equivalent commands:

```powershell
docker compose pull postgres
docker compose build
docker compose run --rm migrate
docker compose run --rm seed
docker compose up -d
```

### Daily commands

```text
make up       Start all services
make down     Stop services and keep database data
make restart  Restart the complete stack
make logs     Follow all service logs
make ps       Show service status
make clean    Stop services and delete the database volume
```

Equivalent Docker commands:

```powershell
docker compose up -d
docker compose down
docker compose logs -f
docker compose ps
docker compose down -v --remove-orphans
```

### Docker service ports

| Service | Host port | Container port |
| --- | ---: | ---: |
| PostgreSQL | `5432` | `5432` |
| Student REST API | `4000` | `4000` |
| Admin REST API | `4100` | `4100` |
| Platform REST API | `4101` | `4101` |
| Student Expo web | `8081` | `8081` |
| Admin Expo web | `8083` | `8083` |
| Platform Expo web | `8084` | `8084` |
| Student web | `5174` | `80` |

Health checks:

```text
http://localhost:4000/health
http://localhost:4100/health
http://localhost:4101/health
```

Swagger:

```text
http://localhost:4000/docs
http://localhost:4100/docs
http://localhost:4101/docs
```

The Docker database uses the `vidya-postgres-data` volume, so data survives `make down`. `make clean` deletes it and the next `make init` creates a fresh database.

## Demo accounts

Run `npm run db:seed` in `student-backend/` (the migration/seed owner) first.

| Role | Email | Password | Use |
| --- | --- | --- | --- |
| Student | `student@vidya.test` | `StudentDemo1!` | Onboarded Class 8 student |
| Student not onboarded | `meera.iyer@vidya.test` | `StudentDemo1!` | Onboarding flow |
| Principal/admin | `principal@vidya.test` | `PrincipalDemo1!` | Admin dashboard and management |
| Teacher | `teacher@vidya.test` | `TeacherDemo1!` | Teacher workspace |
| Platform operator | `superadmin@vidya.app` | `SuperAdmin@123` | Local platform console; override with `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` in `superadmin-backend/.env` |

These platform credentials are development defaults, not seeded database data.
Override them in `superadmin-backend/.env` and never use the defaults in production.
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

- [`student-backend/docs/services.md`](student-backend/docs/services.md)
- [`student-backend/docs/api-guide.md`](student-backend/docs/api-guide.md)
- Swagger at the URLs listed above

## Verification commands

### Student backend

```powershell
cd student-backend
npm run typecheck
npm test
npm run build
```

### Admin backend

```powershell
cd admin-backend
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

PostgreSQL is not running on the configured port. Start PostgreSQL or update `DB_PORT` in the root `.env` to the actual local port, then rerun:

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

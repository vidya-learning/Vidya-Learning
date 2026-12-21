# Split Backend: Student API and Admin API

The backend is one codebase with **two deployable services**, each with its own
entry point, port, Dockerfile and gRPC server:

| Service | Entry point | REST | gRPC | Dockerfile |
| --- | --- | --- | --- | --- |
| Student API | `src/main.student.ts` | `:4000` | `:50051` | `Dockerfile.student` |
| Admin API | `src/main.admin.ts` | `:4100` | `:50052` | `Dockerfile.admin` |
| Legacy combined | `src/main.ts` | `:4000` | `:50051` + `:50052` | `Dockerfile` |

Both services share the same PostgreSQL schema (one migration runner) and the
same JWT secret. Role separation is enforced by which controllers each process
loads plus the existing role guards. The legacy combined entry point remains
for local/backward compatibility and runs both gRPC servers in one process.

## Module ownership

```text
Student API (AppStudentModule)             Admin API (AppAdminModule)
─────────────────────────────              ────────────────────────────
AuthModule (student auth)                  AdminModule (staff auth, admin onboarding)
StudentsModule                             SuperAdminModule (organisations)
SchoolsModule                              ManagementModule (accounts, assignments,
CurriculumModule                              settings, security events, curriculum)
NotificationsModule                        StaffLearningModule (faculty doubts/tasks)
SupportModule                              StaffAnnouncementsModule
StudentLearningModule                      StaffResultsModule
StudentAnnouncementsModule                 FacultyStudyMaterialsModule
StudentResultsModule                       StaffAttendanceModule
StudentStudyMaterialsModule                AdminProgressModule
StudentAttendanceModule
StudentGrpcModule (ProgressService)        AdminGrpcModule (ContentService)

Shared by both: DbModule, MailerModule, AccessModule (global), HealthModule
```

Mixed feature modules (announcements, results, attendance, study materials,
learning) are split into `*-core.module.ts` (service only) and per-surface
modules that register only that service's controllers. The combined modules
with the old names are still used by the legacy `AppModule`.

## gRPC contracts (cross-domain calls)

Proto files live in `student-backend/proto/` and are copied into the build context.

### Student API exposes `vidya.student.v1.ProgressService`

```proto
service ProgressService {
  rpc GetClassProgress (ClassProgressRequest) returns (ClassProgressReply);
}
```

- Caller: admin API (`StudentProgressClient`) for
  `GET /api/v1/admin/classes/:classId/progress`.
- Handler: `src/grpc/student-progress.grpc.controller.ts` → `ProgressService`.
- The admin route checks `AccessService.classAccess` first (principals: any
  class in their school; teachers: assigned classes only).

### Admin API exposes `vidya.admin.v1.ContentService`

```proto
service ContentService {
  rpc ListAnnouncements (AnnouncementsRequest) returns (AnnouncementsReply);
}
```

- Caller: student API (`AdminContentClient`) for `GET /api/v1/announcements`.
- Handler: `src/grpc/admin-content.grpc.controller.ts` → `AnnouncementsService`.

### Failure mode

Each client call is configured by an env mode:

| Variable | Values | Behaviour |
| --- | --- | --- |
| `CONTENT_GRPC_MODE` | `auto` (default), `grpc`, `db` | `auto` tries gRPC (800 ms deadline) then falls back to the shared DB; `grpc` returns 503 when admin is unreachable; `db` skips gRPC. |
| `PROGRESS_GRPC_MODE` | `auto` (default), `grpc`, `db` | Same for the admin → student progress call. |

The gRPC ports are internal only (`0.0.0.0:50051`, `0.0.0.0:50052`). Do not
publish them in production; only the REST ports should be exposed.

## Configuration

Additions to `.env` (see `.env.example`):

```dotenv
STUDENT_API_PORT=4000
ADMIN_API_PORT=4100
STUDENT_GRPC_PORT=50051
ADMIN_GRPC_PORT=50052
STUDENT_GRPC_URL=127.0.0.1:50051
ADMIN_GRPC_URL=127.0.0.1:50052
CONTENT_GRPC_MODE=auto
PROGRESS_GRPC_MODE=auto
# CORS_ORIGINS=http://localhost:8081,http://localhost:5173
```

- `STUDENT_GRPC_URL` / `ADMIN_GRPC_URL` are the addresses the peer service uses
  to reach the other API (inside Docker/Kubernetes use the service DNS names).
- `CORS_ORIGINS` is a comma-separated allowlist. When empty, any origin is
  reflected (development default).
- `GRPC_SERVICE_TOKEN` (optional): when set, both services must share the same
  value; clients send `authorization: Bearer <token>` in gRPC metadata and the
  server rejects missing/wrong credentials with `UNAUTHENTICATED`. When unset,
  internal gRPC calls are unauthenticated (local development only).
- `admin-mobile` now defaults to `http://localhost:4100`; student apps continue
  to use `http://localhost:4000`.

## Running locally

```bash
cd backend
npm run db:migrate     # once against the shared database
npm run db:seed

npm run dev            # runs dev:student + dev:admin together (ports 4000/4100)
npm run dev:student    # student API only
npm run dev:admin      # admin API only
npm run dev:legacy     # legacy combined API only (port 4000)
```

Production build:

```bash
npm run build
npm run start          # runs dist/main.student.js + dist/main.admin.js
npm run start:student
npm run start:admin
npm run start:legacy
```

Swagger: `http://localhost:4000/docs` for student routes and
`http://localhost:4100/docs` for admin routes.

## Docker

```bash
cd backend
docker build -f Dockerfile.student -t vidya-student-api .
docker build -f Dockerfile.admin   -t vidya-admin-api .

docker run --env-file ../.env -p 4000:4000 -p 50051:50051 vidya-student-api
docker run --env-file ../.env -p 4100:4100 -p 50052:50052 vidya-admin-api
```

The existing `Dockerfile` still builds the legacy combined app. CI continues to
run typecheck, unit tests and `npm run build`, which now compiles all three
entry points.
